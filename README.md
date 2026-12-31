# konaito.com

konaitoの「文章と記録」。note・X・Qiitaに掲載した文章を本文まで読める静的サイトです。

## 公開と更新

公開先は **GitHub Pagesのみ**、正規URLは **https://konaito.com/** です。
`main` への更新時にGitHub Actionsがビルド・検証し、`dist/` だけをPagesに配信します。
プルリクエストではビルド・検証だけを実行します。

Node.js 20以降があれば、追加パッケージなしで動きます。

```sh
node build.mjs
node validate.mjs
python3 -m http.server 8080 --directory dist
```

- 記事一覧・初回公開日時・掲載元: `articles.json`
- 検証済み本文・目次: `content/*.json`
- 本文取り込み: `scripts/import-article-bodies.py`（Python標準ライブラリのみ）
- 本文から外す画像の記録: `body-image-excludes.json`
- 共通レイアウト: `template.html`
- 原文を変えない表示補正: `article-format.mjs`（X本文の改行、文字図、確認済みの数式記法）
- トップページ: `template-index.html`
- 月の決め方: `month-model.mjs`
- 一覧と記事の画像: `image-source.mjs`、`assets/headers/`、`header-images.json`、`header-image-excludes.json`
- Mermaidの図: `article-diagrams.mjs` と `assets/media/`（759px以下と960〜1119pxは縦長の版）、改行位置と余白は `tools/mermaid/layouts.mjs`、再生成は `node tools/mermaid/render.mjs`
- 公開後の確認: `node scripts/check-live.mjs https://konaito.com`
- 公開の折れ線グラフ: `publication-chart.mjs`（最初の検証済み公開日時を横軸、作品の通し番号を縦軸に使用）
- スタイル・検索・絞り込み: `assets/style.css` / `assets/script.js`
- 正規URL・検索設定: `site.config.json`
- 記事別カード画像: `assets/og/`
- 画像内のタイトル改行: `social-card-titles.json`
- 日本語見出しの分節: `title-phrases.json`
- 一覧と記事ページの題名で折ってよい位置: `title-wrap.mjs`。分節をまとめ直して単位にし、欄に入る単位は途中で折りません。欄より長い単位は中で折り返します。題名の文字列は変わりません
- 画像の無い記事の札: `thumbnail.mjs`
- カード再生成・テスト: [tools/social-cards/README.md](tools/social-cards/README.md)
- 公開済み出典の検証用一覧: `source-coverage.json`
- 公開ワークフロー: `.github/workflows/pages.yml`

`dist/` は生成物のためコミットしません。`SITE_URL` 環境変数でビルド時の正規URLを上書きできます（HTTPSのオリジンのみ、パスは不可）。
`indexable: false` は検索除外を指示しますが、アクセス制限ではありません。

## 記事データ

52作品・67掲載元（note32、X15、Qiita20）を収録しています。noteの掲載元は [note.com/konaito](https://note.com/konaito) と [note.com/konaito_](https://note.com/konaito_) の2つのアカウントです。
同内容の別媒体掲載は一つの作品にまとめ、掲載元をnote → X → Qiitaの順で並べます。
同じ媒体で別版として掲載された作品は区別します。

初回公開日時を比較し、最も早い日時を日本時間（Asia/Tokyo）へ変換して一覧の日付に使います。
更新日時を初回公開日には使いません。出典を追加するときは `source-coverage.json` のURL・日時・件数も更新してください。
検証では重複URL・ID、不正日付、日時と日本時間の日付の不一致、確認済み出典との差分、生成HTMLを確認します。

各作品の `categories` は該当するカテゴリの配列、`primaryCategory` はその中で最もふさわしい1つです。一覧では複数カテゴリを文字で表示し、絞り込みはそのどれに一致しても表示します。グラフの点の色は `primaryCategory` だけを使います。カテゴリ名は `article-model.mjs`、色は `publication-chart.mjs` に定義し、全作品の一覧・フィルター・点の対応を検証します。

記事の見出しは、このサイトの本文ページ `/articles/<id>/` へつながります。本文の収録対象は全作品です。各本文は、掲載元の優先順位（note → X → Qiita）に沿って選んだ公開版を収録します。別媒体の掲載先も残しています。一覧の紹介文は短い編集要約で、本文の代わりには使いません。本文の画像は掲載元のまま載せます。指摘を受けた画像は、下の「本文の画像を1枚外す手順」で外します。

トップのグラフは全作品を古い順に1点ずつ表示し、横軸の間隔は実際の経過時間に比例します。同日の作品も公開日時で並べ、日時まで同一ならID順で固定します。点の色と凡例は既存の4ジャンル（AIと仕事、人間と暮らし、社会と未来、技術を試す）を表します。点にマウスを重ねるかタップすると作品名・初出日・何本目か・ジャンルを確認できます。キーボードではTabで入り、矢印キー・Home・Endで点を移動し、Escapeで閉じます。外側をタップしても閉じられます。

本文はHTMLとして事前生成されるので、JavaScriptを無効にしても読めます。目次、段落、見出し、リスト、引用、コード、表、画像を表示します。埋め込みプレーヤーはリンクに置き換え、第三者の実行スクリプトは読み込みません。

文字による図は改行・空白を保持し、半角と日本語が1:2になる小さな同梱フォントで表示します。画面より広い図やコードは、その枠の中だけ横にスクロールできます。`content/` の取得原文は変更せず、目視確認済みの2図のみ罫線と余白を整えています。原文が変わるとハッシュ照合が外れ、古い図への置換はされません。`tests/article-format.mjs` は全本文で文言・数値・ラベルの保持を検証します。

文字図フォントはNoto Sans Mono / Noto Sans Mono CJK JPの使用文字サブセットです。OFLと著作権表示は `assets/fonts/` に同梱し、外部フォントサービスには接続しません。再生成用の任意スクリプトは `tools/build-diagram-fonts.py`（Python fontToolsとOSの公式Notoフォントが必要）。通常ビルドでは実行不要です。CSSの `size-adjust` でLatin 600-unitを500-unitへ揃え、日本語1000-unitと組み合わせています。

初出の日付と、このサイトへの本文掲載日は区別します。`articles.json` の `sitePublicationDate` がその作品の収録日です。指定の無い作品は `site.config.json` の `articlePublicationDate` を使います。あとから足す作品には `sitePublicationDate` を書き、`articlePublicationDate` は変えません。構造化データの `datePublished` にはこのサイトでの掲載日を使い、元記事は `isBasedOn` と掲載元リンクで示します。元媒体のcanonical設定は変更していません。
削除・非公開・下書きの記事や、公開元で確認できない本文履歴は収録対象外です。
追跡Cookieとアクセス数表示は使用していません。

## トップの並び

初回公開日（日本時間）の月で記事をまとめ、投稿のある最も新しい月を先頭に出します。月はビルド時に記事データから決めます。ビルドした日付や、このサイトへの掲載日は使いません。新しい年になっても投稿が無いうちは、最後に投稿のあった月が先頭に残ります。

それより前の月は同じページの下に並び、月の一覧から移れます。投稿の無い月は出しません。題名の検索とテーマの絞り込みは、全作品が対象です。JavaScriptが無くても全作品へのリンクをたどれます。

見た目は news.konaito.com（[konaito/x-tl-digest](https://github.com/konaito/x-tl-digest)、MIT）に合わせています。月見出しの挿絵は下の「月見出しの挿絵」に書きます。

## 月見出しの挿絵

このサイトの記事の題材から描いた盆景です。下の太い罫を地面にします。600px以上は `assets/bonkei.svg`、599px以下は庵と盆栽の松の2題材に絞った `assets/bonkei-narrow.svg` を、件数の行の右に低く置きます。600〜759pxは広い幅の絵を、見出しの右に小さく置きます。どの月でも同じ絵です。2枚とも `python3 tools/build-month-art.py` で作り直せます。飾りなので代替テキストは空です。

| 描いたもの | 題材にした記事（`articles.json` のid） | 狭い幅の版 |
| --- | --- | --- |
| 岩の上の庵と石段、岩から生える松 | `genius-hermit` | あり |
| 坂で荷を押し上げる人 | `friction` | なし |
| 盆栽の大きな松 | `digital-nature-engineer` | あり |
| 松を剪定するはさみを持った腕と、切った葉 | `digital-nature-engineer`、`one-product-one-agent` | なし |
| 椀と箸で食事をする人、湯気 | `exchange` | なし |
| 向かいの空いた腰掛け | `exchange` | なし |
| 朱色の紙飛行機と点線の軌跡 | `push-ai` | なし |
| 図形を描いた黒板 | `lean-p-np`、`math-as-values` | なし |
| 焚き火にくべるコイン（トークン） | `burning-tokens` | なし |
| 点と線のつながり | `complex-society`、`knowledge-space` | なし |

山、遠くの松、雲、かすみ、地面の草むらは背景で、特定の記事はありません。

## 一覧と記事の画像

作品ごとの画像は、次の順で決めます。

1. 掲載元の見出し画像(noteの `data.eyecatch`、Xの記事カバー)
2. 無ければ、元記事のページが持つOGP画像。note、Qiita、Xの順に試します
3. OGP画像も取れなければ、ビルドがテーマ名と題名と「konaito」を入れた札を作ります

`header-image-excludes.json` に外した記録がある作品は、札にします。アクセスを拒否した掲載先(HTTP 401、403、429、451)には、別の方法で取りに行きません。

画像は掲載先から直接読み込まず、変換して `assets/headers/` にコミットしたものを配ります。一覧用は幅720px、記事ページ用は幅1120pxまでです。切り抜きや書き足しはせず、位置情報などのメタデータを消します。通常のビルドとCIは外部へ取りに行かず、追加パッケージも要りません。一覧の画像の枠の幅を `assets/style.css` で変えるときは、`build.mjs` の `sizes` もそろえます。

記事を足すときは次のコマンドで取り込みます。上の順を自動で試し、画像が無ければ何も足さず、理由を表示します。macOSの `sips` を使います。

```sh
node scripts/import-header-image.mjs <article-id>
node scripts/import-header-image.mjs <article-id> --platform X
node scripts/import-header-image.mjs <article-id> --ogp
node scripts/import-header-image.mjs <article-id> --platform X --source <画像のURL>
```

`--ogp` は見出し画像の手順を飛ばします。`--source` は、前に取得した画像のURLを直接指定します。記事ページの代替テキストは `--alt` で指定します。画像の中の文が題名と違うときに、その文を書きます。同じなら指定しません。一覧の画像は見出しの隣に出るので空にします。

コミットする前に画像を目で見てください。publicのリポジトリなので、一度コミットした画像は履歴に残ります。

### 画像を1本だけ外して札に戻す

1. `header-image-excludes.json` に `"<article-id>": "<理由>"` を書きます
2. `header-images.json` から同じidの項目を消します
3. `git rm assets/headers/<article-id>-small.jpg assets/headers/<article-id>-large.jpg` を実行します
4. `node build.mjs && node validate.mjs` を実行し、mainへマージします

見出し画像とOGP画像のどちらも同じ手順です。サイトからは消えますが、gitの履歴には残ります。

## 題名入りの画像と札

QiitaのOGP画像には題名が描かれているので、札と同じ扱いにします。

- 記事ページの冒頭では、幅300pxまでにします
- トップの最新の月の先頭がこの扱いの作品なら、画像を出さず、題名と要約を大きく組みます。検索や絞り込みの間は、ほかの記事と同じく画像を出します

札は画像ファイルを作らず、HTMLに直接書くSVGです。一覧、テーマ別ページ、記事ページの冒頭、「あわせて読む」に出ます。

- 比率は見出し画像の枠と同じです。地の色はテーマごとに変え、印の色は公開の折れ線グラフの点の縁と同じです
- 改行は `social-card-titles.json` の指定を使います。指定どおりだと字が大きく縮む場合と指定が無い場合は、`title-phrases.json` の分節などから自動で選びます。行数は4行までで、行の長さに合わせて字の大きさを変えます
- 4行に収まらない題名は、副題か文の区切りまでにして「…」を付けます。現在の作品はすべて全文が入ります
- 英語の名前の中、否定の語と名詞の間、文の区切りや副題の始まりをまたぐ行は避けます。名前が1行に入らないときは、最初の語の後で折ります。この条件を `social-card-titles.json` の指定より守れる改行があれば、そちらを使います
- 字の幅は文字の種類から見積もります。枠の端に近い行は `textLength` で幅を固定し、ほかの行には幅の余裕を残して、端末の字体の違いではみ出さないようにしています
- ページ下の「新しい記事」「前の記事」は題名だけです

## アクセス解析

閲覧の状況を知るために、運営者のアクセス解析（analytics.fybe.jp）を使います。ページを開くと、ページのURL、直前に見ていたページのURL、ブラウザとOSの種類、端末の種類、国、ブラウザに保存した番号（localStorageの `my_tracker_sid`）を記録します。番号は、ブラウザのサイトデータを消すと無くなります。

読み込みのコードは `build.mjs` の `analyticsLoader` にあり、404ページ以外の全ページのheadに入ります。ホスト名が `konaito.com` のときだけ動くので、手元で `dist/` を開いた分や、別のドメインで公開した分は記録しません。
記録するのは `data-include` に並べたパス（`/`、`/articles/*`、`/themes/*`）だけです。新しい種類のページを足すときは、このパスも足してください。

## 独自ドメイン

GitHubの Settings → Pages で Source を **GitHub Actions**、Custom domain を **konaito.com** に設定します。
Actions配信ではリポジトリの `CNAME` ファイルは不要です。

DNSは現在のレコードを確認・保管したうえで、Web配信に関係するレコードだけを変更します。
MX、TXT、他のサブドメインやネームサーバーは変更しません。
GitHubへ独自ドメインを登録してからDNSを切り替えてください。

- apex（`@`）のA: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
- IPv6を使う場合のAAAA: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`
- `www` のCNAME: `konaito.github.io`（リポジトリ名を含めない）

DNSプロキシを使う場合は証明書・リダイレクトに影響するため、切り替え前に確認してください。
DNS検証と証明書発行が完了したらHTTPSを有効化し、ページ・CSS・JavaScriptの取得を確認します。

[GitHubの独自ドメイン設定](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

## 検索と共有

- 各記事に固有のtitle、description、HTTPS canonical、Open Graph / Xカード情報を生成します
- JSON-LDはWebSite・Person・CollectionPage・Article・BreadcrumbListをページの実体に合わせて出力します
- `sitemap.xml` にはトップ、テーマ、全本文の正規URLのみを収録し、`robots.txt` から案内します
- 日付を新しく見せるための `lastmod` は出力しません
- `404.html` はnoindex。GitHub Pagesが見つからないURLに404のHTTPステータスで配信します
- `indexable: false` では全ページをnoindexにし、サイトマップは空にします。robots.txtはクロールを許可し、検索エンジンがnoindexを読めるようにします

OG/Xカードは1200×630の画像内にタイトルを描画します。画像専用の改行指定（\n / <br>）とBudouXによる分節を使い、メタタグ内に改行は入れません。公開ページの見出しには同じ分節データを静的な `<wbr>` として使います。ブラウザへ日本語解析ライブラリや外部フォントを送る必要はありません。

Search Consoleに送信するURLは https://konaito.com/sitemap.xml です。サイトマップ送信や構造化データは、登録や順位を保証しません。

## 作品の追加手順

1. 公開元で、ログインなしで全文を読める公開記事であることを確認します。限定公開、有料、メンバー限定の本文は収録しません
2. `articles.json` に作品を足します。`sitePublicationDate` にはサイトへ掲載する日を書きます。収録済みの作品と同じ内容なら、その作品の `sources` に掲載元を足します
3. `source-coverage.json` のURL・日時・件数を更新します
4. 下の「本文の更新手順」の形式で本文を書き出し、`python3 scripts/import-article-bodies.py --add export.json` で取り込みます。`--add` は新しい作品の本文だけを書き、既存の本文は変えません。既存の作品IDが含まれると中断します
5. `social-card-titles.json` に改行を指定し、[カードを再生成](tools/social-cards/README.md)します
6. `node scripts/import-header-image.mjs <article-id>` で画像を取り込みます。順番は上の「一覧と記事の画像」にあります
7. ビルド、検証、`tests/` と `tools/social-cards` のテストを実行します

本文は掲載元の先頭（note → X → Qiitaの順）の版を使います。先頭でない掲載元の版を本文にしている作品は、`bodySourceUrl` にそのURLを書きます。収録済みの作品にあとから上位の掲載元を足すときは、本文を差し替えないためにこの指定を使います。

## 本文の更新手順

1. 公開元で全文・公開日・画像を確認し、既存の作品IDに紐付けます
2. 本文だけのHTMLを、`articles` 配列内の `id`、`sourceUrl`、`sourceTitle`、`html`、`extractedAt`、`notes` として保存します
3. `python3 scripts/import-article-bodies.py export.json` で許可したHTML要素だけを取り込み、目次を作ります。`content/` のJSON配列を合成して読み込みます。再取り込み時は作品ごとのファイルに整理されます
4. `python3 tests/import-article-bodies.py` と `node build.mjs && node validate.mjs` を実行します
5. 原文と本文、出典リンク、モバイル表示を確認して公開します

抽出の不足や取得できない本文を、要約・生成文で埋めないでください。設定で収録対象となった全作品の検証済み本文が揃わなければビルドは失敗します。

## 本文の画像を1枚外す手順

1. 外す画像のURLを調べ、ファイル名の部分を控えます。noteは `/img/` の後から拡張子の前まで、Xは `/media/` の後から `?` の前まで、QiitaはURLに含まれる画像ごとの英数字（UUIDなど）です
2. `body-image-excludes.json` に、作品ID、控えた文字列、理由を足します。同じ画像を複数の作品で使っている場合は、それぞれの作品に足します

   ```json
   {
     "作品ID": {
       "控えた文字列": "外す理由"
     }
   }
   ```

3. `python3 scripts/import-article-bodies.py --apply-excludes` を実行します。`content/` の本文にある画像が、掲載元の記事へのリンクに置き換わります。`changedArticles` に作品IDが出ることを確かめます。取り込み用のJSONは要らず、外部への取得もしません
4. `node build.mjs && node validate.mjs` を実行します。記録に足した画像が本文に残っていると、ここで失敗します
5. `body-image-excludes.json` と `content/` の変更をコミットし、プルリクエストをマージすると公開されます

記録した画像は、本文を取り込み直しても戻りません。キャプションは残るので、不要なら `content/` の該当する `<figcaption>` を消します。

`externalOnlyArticles` に指定した作品は、一覧に元の掲載先だけを残します。本文を公開データに含めると検証が失敗します。現在は全52作品を著者の方針に沿って全文無料で収録しています。収録対象を変える前に著者の公開方針を確認してください。

設計の参照資料: [Google SEOスターターガイド](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)、[サイトマップ](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)、[canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)、[Article構造化データ](https://developers.google.com/search/docs/appearance/structured-data/article)
