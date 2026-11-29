"use strict";

// Outlines use a shared 200 × 160 drawing area.
const SQUISHY_SHAPES = [
  ["dumpling", "Dumpling", 0, "M23 112 Q16 86 37 65 Q49 52 56 39 Q62 29 69 46 Q78 50 81 28 Q85 16 95 40 Q104 44 111 25 Q119 14 125 41 Q132 54 143 40 Q152 36 153 56 Q181 72 178 112 Q176 143 103 145 Q30 145 23 112Z"],
  ["cube", "Jelly Cube", 0, "M44 21H156Q178 21 178 43V124Q178 146 156 146H44Q22 146 22 124V43Q22 21 44 21Z"],
  ["ball", "Stress Ball", 0, "M100 9C151 9 177 40 177 80S151 151 100 151S23 123 23 80S49 9 100 9Z"],
  ["bao", "Bao Bun", 5, "M20 107Q20 73 55 49Q81 30 91 16Q97 7 104 17Q121 35 148 49Q182 70 180 107Q177 145 100 148Q23 145 20 107Z"],
  ["cat-paw", "Cat Paw", 5, "M29 99Q13 90 19 71Q24 58 38 62Q29 42 43 31Q57 20 68 38Q65 15 83 10Q103 5 105 32Q116 11 132 19Q147 25 140 48Q153 36 167 46Q184 60 171 82Q188 97 173 123Q153 151 100 151Q43 152 29 126Q23 116 29 99Z"],
  ["heart", "Sweetheart", 5, "M100 148Q92 149 41 105Q9 76 17 48Q26 18 55 20Q82 21 100 48Q118 21 145 20Q174 18 183 48Q192 76 159 105Q108 149 100 148Z"],
  ["cat", "Kitty Head", 5, "M28 83Q21 56 24 24Q25 9 38 16L73 39Q101 30 128 39L162 16Q175 9 176 24Q179 56 172 83Q191 127 150 143Q101 160 50 143Q9 127 28 83Z"],
  ["cloud", "Puffy Cloud", 5, "M35 135C5 131 11 82 36 77C31 46 52 33 71 37C79 6 122 7 131 38C153 27 177 43 173 68C193 76 200 119 173 132Q151 145 100 143Q64 145 35 135Z"],
  ["mochi", "Mochi Pillow", 10, "M24 47Q42 18 77 29Q103 37 129 27Q169 17 179 48Q186 65 177 82Q186 101 173 126Q155 150 130 139Q101 128 78 140Q43 151 25 130Q10 108 22 85Q12 67 24 47Z"],
  ["bear", "Gummy Bear", 10, "M49 72Q28 57 31 33Q36 9 57 10Q75 11 78 34Q105 28 123 34Q127 10 146 10Q168 11 170 34Q172 57 152 72Q170 82 167 101Q164 112 145 114Q165 142 143 151Q122 159 107 133H95Q77 159 56 151Q33 142 54 114Q35 112 32 102Q29 82 49 72Z"],
  ["star-shape", "Puffy Star", 10, "M91 16Q100 0 109 16L128 49L169 53Q187 56 174 70L145 101L154 138Q158 156 140 150L100 131L60 150Q42 156 46 138L55 101L26 70Q13 56 31 53L72 49Z"],
  ["peach-shape", "Peach", 10, "M100 43Q110 11 144 12Q145 33 115 45Q168 26 181 70Q192 116 148 142Q112 159 99 141Q83 159 49 142Q9 121 19 77Q31 36 86 46Q76 30 80 22Q88 18 100 43Z"],
  ["toast", "Toast", 10, "M32 72Q13 65 17 45Q25 13 100 13Q175 13 183 45Q187 65 168 72L166 128Q165 148 146 148H50Q31 148 30 128Z"],
  ["bunny", "Bunny", 15, "M43 83Q25 27 45 9Q65 -7 78 28L88 72H112L122 28Q135 -7 155 9Q175 27 157 83Q180 104 164 129Q150 151 100 151Q50 151 36 129Q20 104 43 83Z"],
  ["frog", "Frog", 15, "M23 84Q15 73 17 57Q20 21 49 21Q73 20 81 47H119Q127 20 151 21Q180 21 183 57Q185 73 177 84Q192 113 169 135Q147 152 100 151Q53 152 31 135Q8 113 23 84Z"],
  ["dino", "Baby Dino", 15, "M29 127Q11 114 21 95Q27 86 43 101L59 94Q60 82 74 84Q62 75 75 64L89 65Q87 55 100 50Q93 24 113 14Q154 2 176 30Q194 52 170 68Q162 74 146 72L146 96Q175 104 171 124Q168 146 145 147H65Q41 147 29 127Z"],
  ["ice-cream", "Ice Cream", 15, "M53 80Q25 67 41 42Q52 11 100 8Q148 11 159 42Q175 68 147 80L118 142Q101 166 83 143Z"],
  ["puff", "Flower Puff", 15, "M73 32Q74 10 100 8Q125 10 128 32Q149 19 166 38Q184 56 165 76Q192 84 183 110Q173 135 148 126Q146 151 121 151Q104 151 100 134Q96 151 79 151Q54 151 52 126Q27 135 17 110Q8 84 35 76Q16 56 34 38Q51 19 73 32Z"],
  ["unicorn", "Unicorn", 20, "M25 102Q10 81 29 66Q18 46 40 39Q42 16 65 23L86 40L111 10Q119 0 124 16L130 44L160 26Q177 22 172 44L163 63Q181 78 180 107Q179 147 112 149Q44 154 25 124Z"],
  ["octopus", "Octopus", 20, "M31 89Q23 20 74 10Q124 -2 154 28Q175 47 169 89Q188 95 190 112Q192 131 174 133Q173 151 150 151Q135 151 128 140Q120 154 100 154Q80 154 72 140Q65 151 50 151Q27 151 26 133Q8 131 10 112Q12 95 31 89Z"]
].map(([id, name, price, outline]) => ({ id, name, price, outline }));

const SQUISHY_TIERS = [[5, 0], [5, 5], [10, 10], [20, 20], [30, 30], [30, 40]]
  .flatMap(([quantity, price]) => Array(quantity).fill(price));

const SQUISHY_COLORS = [
  ["strawberry", "Strawberry", 340, 90, 80], ["buttercream", "Buttercream", 44, 100, 78],
  ["lavender", "Lavender", 268, 79, 82], ["sky", "Sky Blue", 199, 90, 78], ["vanilla", "Vanilla", 43, 63, 89],
  ["mint", "Mint Chip", 153, 66, 76], ["blueberry", "Blueberry", 215, 95, 81],
  ["peach", "Peach Fizz", 18, 96, 79], ["bubblegum", "Bubblegum", 319, 88, 71], ["lemon", "Lemon Drop", 55, 95, 66]
].map(([id, name, hue, saturation, light]) => ({ id, name, hue, saturation, light }));

const COLOR_FAMILIES = [
  ["Rose", 349], ["Coral", 13], ["Mango", 33], ["Honey", 49], ["Lime", 86],
  ["Jade", 145], ["Aqua", 180], ["Ocean", 218], ["Iris", 263], ["Orchid", 302]
];
const COLOR_STYLES = [
  ["Milk", 46, 89], ["Sorbet", 81, 82], ["Jelly", 84, 71], ["Pop", 97, 65], ["Punch", 87, 55],
  ["Cream", 57, 75], ["Dust", 43, 65], ["Velvet", 56, 52], ["Glaze", 61, 60]
];
for (const [style, saturation, light] of COLOR_STYLES) {
  for (const [family, hue] of COLOR_FAMILIES) {
    SQUISHY_COLORS.push({
      id: `color-${family.toLowerCase()}-${style.toLowerCase()}`, name: `${family} ${style}`,
      hue, saturation, light
    });
  }
}
SQUISHY_COLORS.forEach((color, index) => {
  const { hue, saturation, light } = color;
  const shade = (s, l) => `hsl(${hue}, ${s}%, ${l}%)`;
  color.price = SQUISHY_TIERS[index];
  color.colors = [shade(saturation, light), shade(saturation, Math.min(98, light + 16)),
    shade(Math.max(25, saturation - 7), light - 17), shade(Math.max(27, saturation - 18), light - 33)];
});

const SQUISHY_TEXTURES = [
  ["smooth", "Smooth Gel", 0, "gel", "#f3aed7", 300, .27],
  ["clay", "Soft Clay", 5, "clay", "#e7abd1", 2400, .41],
  ["foam", "Slow-Rise Foam", 10, "foam", "#c8b2ed", 1550, .48],
  ["sugar", "Sugar Dust", 10, "sugar", "#d396ce", 530, .24],
  ["jelly", "Bouncy Jelly", 15, "jelly", "#92d6e9", 380, .37],
  ["beads", "Crunchy Beads", 15, "beads", "#ffb794", 660, .30],
  ["glitter", "Glitter Gel", 20, "glitter", "#bf91db", 440, .29],
  ["fuzzy", "Peach Fuzz", 20, "fuzzy", "#f0aeb9", 810, .28],
  ["swirl", "Rainbow Swirl", 30, "swirl", "#b88dd9", 460, .32],
  ["bubble", "Pop Bubbles", 35, "bubble", "#a4dfc8", 230, .23]
].map(([id, name, price, material, sample, recovery, squeeze]) => ({ id, name, price, material, sample, recovery, squeeze }));

const CHARM_ROWS = [
  "star:Star:⭐|bow:Bow:🎀|berry:Berry:🍓|butterfly:Butterfly:🦋|crown:Crown:👑|pink-heart:Pink Heart:🩷|flower:Flower:🌸|sparkle:Sparkle:✨|cherry:Cherries:🍒|sun:Sun:☀️",
  "moon:Moon:🌙|rainbow:Rainbow:🌈|cloud-charm:Cloud:☁️|snowflake:Snowflake:❄️|bolt:Lightning:⚡|drop:Raindrop:💧|comet:Comet:☄️|saturn:Saturn:🪐|planet:Earth:🌎|shooting-star:Shooting Star:🌠",
  "lemon-charm:Lemon:🍋|peach-charm:Peach:🍑|grapes:Grapes:🍇|watermelon:Watermelon:🍉|apple:Apple:🍎|pear:Pear:🍐|blueberries:Blueberries:🫐|pineapple:Pineapple:🍍|kiwi:Kiwi:🥝|mango:Mango:🥭",
  "cookie:Cookie:🍪|cupcake:Cupcake:🧁|candy:Candy:🍬|lollipop:Lollipop:🍭|donut:Donut:🍩|ice-cream-charm:Ice Cream:🍦|cake:Cake:🍰|chocolate:Chocolate:🍫|pretzel:Pretzel:🥨|popcorn:Popcorn:🍿",
  "puppy:Puppy:🐶|kitten:Kitten:🐱|rabbit:Bunny:🐰|bear-charm:Bear:🐻|panda:Panda:🐼|koala:Koala:🐨|fox:Fox:🦊|hamster:Hamster:🐹|frog-charm:Frog:🐸|unicorn-charm:Unicorn:🦄",
  "bee:Bee:🐝|ladybug:Ladybug:🐞|snail:Snail:🐌|shell:Shell:🐚|octopus-charm:Octopus:🐙|fish:Fish:🐠|whale:Whale:🐳|dolphin:Dolphin:🐬|turtle:Turtle:🐢|seal:Seal:🦭",
  "tulip:Tulip:🌷|daisy:Daisy:🌼|sunflower:Sunflower:🌻|rose-charm:Rose:🌹|hibiscus:Hibiscus:🌺|bouquet:Bouquet:💐|sprout:Sprout:🌱|clover:Clover:🍀|mushroom:Mushroom:🍄|cactus:Cactus:🌵",
  "gem:Gem:💎|ring:Ring:💍|key:Key:🗝️|lock:Heart Lock:🔐|button:Button:🔘|beads-charm:Beads:📿|mirror:Mirror:🪞|comb:Comb:🪮|nail-polish:Nail Polish:💅|purse:Purse:👛",
  "balloon:Balloon:🎈|gift:Gift:🎁|confetti:Confetti:🎉|teddy:Teddy:🧸|kite:Kite:🪁|puzzle:Puzzle:🧩|yo-yo:Yo-Yo:🪀|gamepad:Gamepad:🎮|skate:Roller Skate:🛼|soccer:Soccer Ball:⚽",
  "wand:Magic Wand:🪄|rocket:Rocket:🚀|castle:Castle:🏰|carriage:Carriage:🎠|music-note:Music Note:🎵|bell:Bell:🔔|dancer:Ballet Shoes:🩰|paint:Paint Palette:🎨|camera:Camera:📸|treasure:Treasure:🏆"
];
const SQUISHY_CHARMS = CHARM_ROWS.flatMap(row => row.split("|"))
  .map((entry, index) => {
    const [id, name, icon] = entry.split(":");
    return { id, name, icon, price: SQUISHY_TIERS[index] };
  });

const SQUISHY_CATALOG = {
  shape: SQUISHY_SHAPES,
  color: SQUISHY_COLORS,
  finish: SQUISHY_TEXTURES,
  charm: [{ id: "plain", name: "Clear Charms", icon: "–" }, ...SQUISHY_CHARMS]
};
