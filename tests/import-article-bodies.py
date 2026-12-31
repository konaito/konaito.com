import contextlib
import importlib.util
import io
import json
from pathlib import Path
import unittest
import subprocess,sys,tempfile
from unittest import mock
spec=importlib.util.spec_from_file_location('importer',Path(__file__).resolve().parents[1]/'scripts/import-article-bodies.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

class ImportTests(unittest.TestCase):
 def parse(self,html):
  p=module.BodyParser('https://note.com/konaito/n/n873e3164f4d7');p.feed(html);p.close();return p,p.result()
 def test_full_text(self):
  p,result=self.parse('<h1>見出し <em>内側</em></h1><p>そのまま &amp; 保持。</p><pre><code>a &lt; b\n  c</code></pre>')
  self.assertIn('<h2 id="section-1">見出し <em>内側</em></h2>',result)
  self.assertIn('a &lt; b\n  c',result);self.assertEqual(p.toc[0]['text'],'見出し 内側')
 def test_dangerous_markup(self):
  p,result=self.parse('<script>alert(1)</script><p onclick="x()">本文</p><a href="javascript:alert(1)">危険</a><img src="https://example.com/a.png" onerror="x()">')
  self.assertNotIn('alert',result);self.assertNotIn('onclick',result);self.assertNotIn('onerror',result);self.assertIn('本文',result);self.assertIn('loading="lazy"',result)
 def test_nested_drop(self):
  p,result=self.parse('<form><p>不要</p><input><div><button>不要</button></div></form><p>本文</p>')
  self.assertEqual(result,'<p>本文</p>')
 def test_embeds(self):
  p,result=self.parse('<iframe src="https://www.youtube.com/embed/test"></iframe><p>続き</p>')
  self.assertNotIn('<iframe',result);self.assertIn('https://www.youtube.com/embed/test',result);self.assertIn('続き',result)
 def test_internal_article_links(self):
  p,result=self.parse('<a href="https://note.com/konaito/n/n873e3164f4d7">愛</a>')
  self.assertIn('href="/articles/love/"',result)

 def test_note_link_card(self):
  p,result=self.parse('<figure data-src="https://note.com/konaito/n/n873e3164f4d7" embedded-service="note"></figure><p>続き</p>')
  self.assertIn('href="/articles/love/"',result);self.assertTrue(result.endswith('<p>続き</p>'))
 def test_qiita_mermaid(self):
  p,result=self.parse('<iframe src="https://qiita.com/embed-contents/mermaid#x" data-content=\'{"data":"a-&gt;b"}\'></iframe><p>続き</p>')
  self.assertIn('<code class="language-mermaid">a-&gt;b</code>',result);self.assertTrue(result.endswith('<p>続き</p>'))
 def test_add_refuses_existing_body(self):
  with tempfile.NamedTemporaryFile('w',suffix='.json') as f:
   f.write('[{"sourceUrl":"https://note.com/konaito/n/n873e3164f4d7","html":"<p>x</p>"}]');f.flush()
   run=subprocess.run([sys.executable,module.__file__,'--add',f.name],capture_output=True,text=True)
  self.assertNotEqual(run.returncode,0);self.assertIn('are not replaced',run.stderr)
 def import_with_excludes(self,excluded):
  export=[]
  for a in module.ARTICLES:
   source=a.get('bodySourceUrl') or next(s['url'] for platform in ('note','X','Qiita') for s in a['sources'] if s['platform']==platform)
   figures=''.join(f'<figure><a href="https://assets.st-note.com/img/{key}.png?width=2000&amp;height=2000"><img src="https://assets.st-note.com/img/{key}.png?width=800"></a><figcaption>説明</figcaption></figure><img src="https://assets.st-note.com/img/{key}.jpg">' for key in excluded.get(a['id'],{}))
   export.append({'sourceUrl':source,'html':f'<p>本文</p>{figures}<img src="https://example.com/own.png">'})
  with tempfile.TemporaryDirectory() as d:
   given,out=Path(d)/'export.json',Path(d)/'out.json'
   given.write_text(json.dumps(export))
   with mock.patch.object(module,'EXCLUDED_IMAGES',excluded),mock.patch.object(sys,'argv',['import',str(given),str(out)]),contextlib.redirect_stdout(io.StringIO()):
    module.main()
   return {b['id']:b for b in json.loads(out.read_text())}
 def test_excluded_pictures_do_not_return(self):
  excluded={'love':{'fixture-first':'試験用','fixture-second':'試験用'}}
  bodies=self.import_with_excludes(excluded)
  for article_id,keys in excluded.items():
   body=bodies[article_id]
   for key in keys:self.assertNotIn(key,json.dumps(body))
   self.assertEqual(body['images'],['https://example.com/own.png'])
   self.assertEqual(body['html'].count(f'href="{body["sourceUrl"]}" rel="noopener noreferrer">画像は掲載元の記事で見られます</a>'),2*len(keys))
   self.assertEqual(body['html'].count('<figcaption>説明</figcaption>'),len(keys))
 def test_empty_excludes_keep_every_picture(self):
  body=self.import_with_excludes({})['love']
  self.assertEqual(body['images'],['https://example.com/own.png'])
  self.assertNotIn('画像は掲載元の記事で見られます',body['html'])
 def test_apply_excludes_to_stored_bodies(self):
  article={'id':'love','sourceUrl':'https://note.com/konaito/n/n873e3164f4d7','html':'<div><a href="https://example.com/page"><img src="https://example.com/fixture-linked.png"></a></div><img src="https://example.com/own.png">','images':['https://example.com/fixture-linked.png','https://example.com/own.png'],'notes':[]}
  untouched={**article,'id':'other'}
  with tempfile.TemporaryDirectory() as d:
   content=Path(d)/'content';content.mkdir()
   (content/'parts.json').write_text(json.dumps([article,untouched]))
   with mock.patch.object(module,'ROOT',Path(d)),mock.patch.object(module,'EXCLUDED_IMAGES',{'love':{'fixture-linked':'試験用'}}),mock.patch.object(sys,'argv',['import','--apply-excludes']),contextlib.redirect_stdout(io.StringIO()) as printed:
    module.main()
   applied,other=json.loads((content/'parts.json').read_text())
  self.assertEqual(json.loads(printed.getvalue()),{'changedArticles':['love']})
  self.assertEqual(applied['html'],'<div><p class="media-fallback"><a href="https://note.com/konaito/n/n873e3164f4d7" rel="noopener noreferrer">画像は掲載元の記事で見られます</a></p></div><img src="https://example.com/own.png">')
  self.assertEqual(applied['images'],['https://example.com/own.png'])
  self.assertEqual(other,untouched)

if __name__=='__main__': unittest.main()
