# UNDERFOOT. — জুতার ছবির prompt

দশটা জুতা, সব আমাদের নিজের design। প্রতিটার জন্য নিচের **মূল prompt** আর সেই জুতার লাইনটা একসাথে AI tool-এ দিন (ChatGPT, Gemini, Midjourney, Ideogram, যেটা আছে)। সব ছবিতে আলো আর angle একই থাকলে wall-এ সেটের মতো দেখাবে।

## নিয়ম (সব ছবির জন্য)

- একটা জুতা, জোড়া না। পুরো পাশ থেকে (side profile), **পায়ের আঙুলের দিক ডানে**।
- পেছনে সাদামাটা হালকা ধূসর background। লেখা, logo, brand-এর চিহ্ন কিছু থাকবে না।
- পুরো জুতা ফ্রেমের ভেতরে, চারপাশে একটু ফাঁকা জায়গা।
- ছবি অন্তত 1600 px চওড়া, 3:2 বা 4:3 মাপে।
- Toe বাঁদিকে চলে এলে আবার বানাতে হবে না, ফাইলের নামে `-flip` দিলেই script উল্টে দেবে।

## মূল prompt (প্রতিবার আগে বসাবেন)

```
Studio product photograph of a single sneaker, exact side profile view of the outer side,
toe pointing to the right, camera at sole height, 85mm lens, no perspective distortion.
Soft diffused key light from the upper left, gentle fill from the right, realistic materials
and stitching, crisp focus across the whole shoe. Plain seamless light grey background,
no props, no text, no logos, no brand marks, no watermark. The whole shoe in frame with
margin on every side. Photorealistic, high resolution.
```

## দশটা জুতা

**01 — KITE 01 · Volt / Black**
```
A featherweight racing flat: volt-yellow engineered mesh upper with four black diagonal
speed lines, a black heel clip, black flat laces, and a very thin white racing sole.
```

**02 — DUNE 02 · Tan / Crepe**
```
A desert-boot sneaker hybrid: mid-cut, brushed tan nubuck upper with a slightly darker
tan toe and heel panel, dark brown waxed laces through five eyelets, and a thick natural
honey crepe rubber sole with a speckled texture.
```

**03 — ORBIT 03 · Onyx / Silver**
```
A chunky futuristic running shoe: onyx black mesh upper with large reflective silver
overlay panels, silver laces, a thick white sculpted midsole with wave lines, and a
visible ice-blue translucent air unit in the heel.
```

**04 — MOSS 04 · Moss / Brick**
```
A low hiking sneaker: moss-green ripstop upper, brown leather toe bumper and heel panel,
brick-red round laces, a padded collar, and a dark brown rubber outsole with deep lugs.
```

**05 — BLOOM 05 · Blush / Chalk**
```
A low-top court sneaker in blush-pink leather with diamond quilting on the side panels,
tonal pink laces, and a clean chalk-white cupsole with visible stitching around it.
```

**06 — TIDE 06 · Navy / Salt**
```
A laceless canvas slip-on: washed navy canvas upper, elastic side gores, a white rubber
sole with one thin navy line running around it.
```

**07 — EMBER 07 · Onyx / Burnt orange**
```
A high-top sneaker in smooth black leather with a vertical burnt-orange side zip and a
burnt-orange heel pull tab, black laces, and a bone-white sole with a thin orange stripe.
```

**08 — CLOUD 08 · Cloud / Sky**
```
An oversized chunky runner: cloud-white mesh upper with sky-blue overlay panels, white
laces, and an extra-thick soft white foam sole with gentle wave sculpting.
```

**09 — VELVET 09 · Burgundy / Cream**
```
A 1970s retro running shoe in burgundy suede with two cream leather diagonal side stripes,
cream laces, a darker burgundy heel tab, and a ridged gum-rubber sole.
```

**10 — OPAL 10 · Opal / Black**
```
A laceless knit sock sneaker: iridescent stretch knit that shifts from teal to lavender to
rose to gold along the shoe, a black knit collar, and a black sole with deep sculpted grooves.
```

## ছবি বানানোর পরে

1. ছবিগুলো `underfoot-landing/shoes-src/` ফোল্ডারে রাখুন, নাম তাক অনুযায়ী: `01.png`, `02.jpg` … `10.png`। Toe বাঁদিকে থাকলে নাম দিন যেমন `03-flip.png`।
2. Repo-র ভেতর থেকে চালান:
   ```
   underfoot-landing/tools/.venv/bin/python underfoot-landing/tools/prepare-shoes.py
   ```
   Script background কেটে, crop করে `underfoot-landing/shoes/01.webp` … বানাবে আর `manifest.json` লিখবে।
3. পেজ খুললে সেই জুতাগুলো ছবি হয়ে shelf-এ বসবে। যেগুলোর ছবি নেই, সেগুলো 3D-ই থাকবে।

`shoes-src/` git-এ যায় না, শুধু তৈরি করা `shoes/*.webp` যায়।
