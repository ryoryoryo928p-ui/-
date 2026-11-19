# 酒棚ログ

飲んだお酒を記録するサイト。お酒は木の棚に瓶として、カクテルはカウンターにグラスとして並びます。
瓶やグラスをタップすると詳細が見られます。HTML / CSS / JavaScript だけで動きます。

## ファイル

- `index.html` … ページ
- `style.css` … 見た目
- `app.js` … 瓶やグラスの絵、並べ方、詳細の表示
- `drinks.json` … 記録データ（ここだけ編集すればOK）

## 見かた

`index.html` をダブルクリックで開くと、ブラウザの制限で `drinks.json` を読み込めません。
このフォルダで次を実行して、`http://localhost:8000` を開いてください。

```
python3 -m http.server
```

GitHub Pages で公開した場合はそのまま見られます。

## 1本追加するとき

`drinks.json` の `bottles` の最後に1件足します（前の件の `}` のあとにカンマを忘れずに）。

```json
{
  "name": "お酒の名前",
  "type": "wine",
  "date": "2026-11-20",
  "place": "飲んだ場所",
  "rating": 4,
  "memo": "感想"
}
```

`type` に書けるもの: `beer`（ビール） `wine`（ワイン） `sake`（日本酒） `shochu`（焼酎） `whisky`（ウイスキー） `other`（その他）

## カクテルを1杯追加するとき

`cocktails` の最後に1件足します。

```json
{
  "name": "ジントニック",
  "glass": "highball",
  "base": "ジン",
  "ingredients": ["ジン 45ml", "トニックウォーター 適量", "ライム"],
  "date": "2026-11-20",
  "place": "飲んだ場所",
  "rating": 4,
  "memo": "感想"
}
```

`glass` に書けるもの: `martini`（カクテルグラス） `coupe`（クープ） `rocks`（ロック） `highball`（タンブラー） `mug`（銅のマグ）

## 好みで足せる項目

- `"color": "#d4ebbd"` … 瓶の色やカクテルの色を変える
- `"garnish": "mint"` … カクテルの飾り（`olive` `cherry` `lime` `orange` `mint` `none`）
- `"sample": true` … サンプルの印。自分の記録には付けない（全部消すと「サンプルです」の表示も消えます）
