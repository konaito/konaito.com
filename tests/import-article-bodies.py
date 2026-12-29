import importlib.util
from pathlib import Path
import unittest
import subprocess,sys,tempfile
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

if __name__=='__main__': unittest.main()
