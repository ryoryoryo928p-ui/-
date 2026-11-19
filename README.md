# BAR marron

飲んだお酒を記録する、隠れ家BAR風のサイト。HTML / CSS / JavaScript だけで動きます。

- 瓶のお酒 → 木の酒棚
- カクテル → カウンターのグラス
- 缶のお酒 → カウンター裏の冷蔵庫（扉をタップすると開きます）

瓶・グラス・缶をタップすると詳細が見られます。

開くと最初に夜の路地裏が出て、扉をタップすると店内に入ります（約2.5秒）。
「スキップ」で飛ばせます。「次回から演出なしで入る」にチェックすると、そのブラウザでは次から直接店内が出ます。
ページ下の「入口に戻る」でもう一度見られます。

## ファイル

- `index.html` … ページ
- `style.css` … 見た目
- `app.js` … 瓶・グラス・缶の絵、並べ方、詳細の表示、冷蔵庫の扉
- `entrance.js` … 入店の演出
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

## 缶を1本追加するとき

`cans` の最後に1件足します。

```json
{
  "name": "グレープフルーツサワー",
  "type": "chuhai",
  "flavor": "グレープフルーツ",
  "abv": 5,
  "size": 350,
  "date": "2026-11-20",
  "place": "飲んだ場所",
  "rating": 4,
  "memo": "感想",
  "color": "#f08a7a"
}
```

`type` に書けるもの: `chuhai`（酎ハイ） `beer`（缶ビール） `highball`（ハイボール缶） `other`（その他）

`abv` は度数（%）、`size` は容量（`350` か `500`。500 は背の高い缶になります）。

## 好みで足せる項目

- `"color": "#d4ebbd"` … 瓶の色、カクテルの色、缶の色（酎ハイは味の色）を変える
- `"garnish": "mint"` … カクテルの飾り（`olive` `cherry` `lime` `orange` `mint` `none`）
- `"sample": true` … サンプルの印。自分の記録には付けない（全部消すと「サンプルです」の表示も消えます）
