/**
 * The street-food menu: twenty Korean foods across five stalls, each with its
 * name in Hangul, the romanisation (Revised Romanisation, common spellings
 * kept where they are better known), an English name, a typical street price
 * in won and a short plain description. Loaded with the food chunk only.
 */
import type { FoodStallId } from "./stalls";

export type FoodId =
  | "tteokbokki"
  | "eomuk"
  | "gimbap"
  | "sundae"
  | "twigim"
  | "japchae"
  | "mandu"
  | "ramyeon"
  | "kimchi-jjigae"
  | "bibimbap"
  | "hotteok"
  | "bungeoppang"
  | "gyeran-ppang"
  | "patbingsu"
  | "banana-milk"
  | "sikhye"
  | "dakkochi"
  | "hoeori-gamja"
  | "chikin"
  | "bindaetteok";

export type Food = {
  id: FoodId;
  stall: FoodStallId;
  ko: string;
  roman: string;
  en: string;
  /** Typical street price in won. */
  won: number;
  /** What it is. */
  about: string;
  /** How it tastes, and where and when people eat it. */
  when: string;
};

export const FOODS: readonly Food[] = [
  {
    id: "tteokbokki",
    stall: "bunsik",
    ko: "떡볶이",
    roman: "tteokbokki",
    en: "Spicy rice cakes",
    won: 4500,
    about: "Chewy cylinders of rice cake simmered in a thick sauce of gochujang (red chilli paste), sugar and broth, usually with fish cake, spring onion and a boiled egg.",
    when: "Sweet first, then hot. The best-known Korean street snack: sold at bunsik snack bars and market stalls, and a classic after school.",
  },
  {
    id: "eomuk",
    stall: "bunsik",
    ko: "어묵",
    roman: "eomuk (odeng)",
    en: "Fish cake skewers",
    won: 1000,
    about: "Sheets of fish cake, made from ground white fish, folded onto long skewers and kept warm in a light broth of anchovy, kelp and radish.",
    when: "Soft and savoury. You pay per skewer and sip the hot broth from a paper cup for free; a favourite on cold days.",
  },
  {
    id: "gimbap",
    stall: "bunsik",
    ko: "김밥",
    roman: "gimbap",
    en: "Seaweed rice roll",
    won: 3500,
    about: "Rice seasoned with sesame oil and rolled in dried seaweed (gim) around pickled radish, spinach, carrot, egg and ham or fish cake, then sliced into rounds.",
    when: "Mild, nutty and easy to carry. A cheap lunch, and the classic food for school trips, picnics and long drives.",
  },
  {
    id: "sundae",
    stall: "bunsik",
    ko: "순대",
    roman: "sundae",
    en: "Korean blood sausage",
    won: 4500,
    about: "Pork intestine stuffed with glass noodles, pork blood and sticky rice, then steamed and sliced. Often served with steamed liver and lung.",
    when: "Soft, mild and a little chewy, dipped in salt mixed with pepper. Usually sold beside tteokbokki at snack stalls.",
  },
  {
    id: "twigim",
    stall: "bunsik",
    ko: "튀김",
    roman: "twigim",
    en: "Fried snacks",
    won: 3000,
    about: "Pieces fried in a light batter: sweet potato, squid, mixed vegetables and gimmari (seaweed rolls filled with glass noodles).",
    when: "Crisp outside, soft inside. People dunk them in tteokbokki sauce; three or four pieces make a snack.",
  },
  {
    id: "japchae",
    stall: "hansik",
    ko: "잡채",
    roman: "japchae",
    en: "Glass noodle stir-fry",
    won: 6000,
    about: "Glass noodles made from sweet potato starch, stir-fried with spinach, carrot, onion, mushrooms and beef in soy sauce, finished with sesame oil.",
    when: "Slippery, chewy and lightly sweet. A dish for holidays, birthdays and parties, eaten warm or at room temperature.",
  },
  {
    id: "mandu",
    stall: "hansik",
    ko: "만두",
    roman: "mandu",
    en: "Dumplings",
    won: 5000,
    about: "Dumplings filled with pork, tofu, glass noodles, chives and often kimchi; steamed, boiled, or pan-fried until crisp (gun-mandu).",
    when: "Juicy and savoury, dipped in soy sauce with vinegar. Eaten all year; dumpling soup (manduguk) is a New Year dish.",
  },
  {
    id: "ramyeon",
    stall: "hansik",
    ko: "라면",
    roman: "ramyeon",
    en: "Ramen",
    won: 3500,
    about: "Instant noodles in a spicy red broth, often cooked with an egg, spring onion and a slice of cheese.",
    when: "Salty, hot and quick. By the Han River, convenience stores have machines that cook a cup in a couple of minutes to eat outside.",
  },
  {
    id: "kimchi-jjigae",
    stall: "hansik",
    ko: "김치찌개",
    roman: "kimchi jjigae",
    en: "Kimchi stew",
    won: 8000,
    about: "Well-fermented kimchi (napa cabbage salted and fermented with chilli flakes, garlic, ginger and fish sauce) simmered with pork and tofu.",
    when: "Sour, spicy and warming, eaten bubbling with rice. Kimchi itself comes with almost every meal, and making it together each autumn, kimjang, is on UNESCO's heritage list.",
  },
  {
    id: "bibimbap",
    stall: "hansik",
    ko: "비빔밥",
    roman: "bibimbap",
    en: "Mixed rice bowl",
    won: 9000,
    about: "Rice topped with seasoned vegetables (namul), beef, a fried egg and a spoon of gochujang, stirred together just before eating.",
    when: "Fresh, savoury and a little spicy. The city of Jeonju is famous for it; in a hot stone bowl (dolsot) the rice at the bottom turns crisp.",
  },
  {
    id: "hotteok",
    stall: "sweets",
    ko: "호떡",
    roman: "hotteok",
    en: "Sweet filled pancake",
    won: 2000,
    about: "A ball of yeasted dough filled with brown sugar, cinnamon and chopped nuts, pressed flat on a hot griddle and fried until golden.",
    when: "The sugar melts into a hot syrup, so careful with the first bite. A winter street treat; Busan's version is stuffed with seeds.",
  },
  {
    id: "bungeoppang",
    stall: "sweets",
    ko: "붕어빵",
    roman: "bungeoppang",
    en: "Fish-shaped pastry",
    won: 2000,
    about: "Batter baked in a fish-shaped iron mould (bungeo is a crucian carp) around sweet red bean paste, or custard. There is no fish in it.",
    when: "Crisp edges, soft middle, sweet filling. Sold from carts in the cold months, usually a few for a couple of thousand won.",
  },
  {
    id: "gyeran-ppang",
    stall: "sweets",
    ko: "계란빵",
    roman: "gyeran-ppang",
    en: "Egg bread",
    won: 2000,
    about: "A small oblong loaf of fluffy, slightly sweet batter with a whole egg baked on top.",
    when: "Sweet and salty at once, and filling. A warm winter snack from street carts, popular with students.",
  },
  {
    id: "patbingsu",
    stall: "sweets",
    ko: "팥빙수",
    roman: "patbingsu",
    en: "Shaved ice with red beans",
    won: 9000,
    about: "A mound of finely shaved ice or frozen milk topped with sweet red beans (pat), condensed milk and small rice cakes.",
    when: "Cold, creamy and sweet. The summer dessert in Korea, made big enough to share with spoons all round.",
  },
  {
    id: "banana-milk",
    stall: "sweets",
    ko: "바나나우유",
    roman: "banana uyu",
    en: "Banana milk",
    won: 1800,
    about: "Sweet banana-flavoured milk, best known in a squat, round bottle that has been on Korean shelves since the 1970s.",
    when: "Light, sweet and nostalgic. A convenience-store favourite, and a classic drink after a trip to the public bathhouse.",
  },
  {
    id: "sikhye",
    stall: "sweets",
    ko: "식혜",
    roman: "sikhye",
    en: "Sweet rice drink",
    won: 2000,
    about: "Cooked rice steeped in water with malted barley until the grains turn sweet, then chilled; soft rice grains float on top.",
    when: "Mild, sweet and refreshing. Served after meals and on holidays, and sold in cans and at jjimjilbang saunas.",
  },
  {
    id: "dakkochi",
    stall: "cart",
    ko: "닭꼬치",
    roman: "dakkochi",
    en: "Chicken skewers",
    won: 4000,
    about: "Pieces of chicken thigh threaded with spring onion, grilled and brushed with a sticky sauce: sweet soy-garlic, or spicy.",
    when: "Smoky, sticky and juicy. Sold from street carts and at night markets, eaten on the spot.",
  },
  {
    id: "hoeori-gamja",
    stall: "cart",
    ko: "회오리감자",
    roman: "hoeori-gamja",
    en: "Tornado potato",
    won: 4500,
    about: "A whole potato cut in one long spiral, stretched along a stick, deep-fried and shaken with seasoning such as cheese or onion powder.",
    when: "Crunchy and salty, one ring at a time. Found at festivals, amusement parks and busy street stalls.",
  },
  {
    id: "chikin",
    stall: "pocha",
    ko: "치킨",
    roman: "chikin",
    en: "Korean fried chicken",
    won: 5000,
    about: "Chicken fried twice for a thin, crackly crust: plain (huraideu), or tossed in sweet and spicy yangnyeom sauce. A paper cup of it at a stall.",
    when: "Crunchy and juicy, with pickled radish on the side. With beer it is chimaek, and people have it delivered to Han River parks.",
  },
  {
    id: "bindaetteok",
    stall: "pocha",
    ko: "빈대떡",
    roman: "bindaetteok",
    en: "Mung bean pancake",
    won: 6000,
    about: "Ground mung beans mixed with kimchi, bean sprouts and pork, fried in a thick round in plenty of oil until the edges are crisp.",
    when: "Nutty and savoury, dipped in soy sauce with onion. Famous at Seoul's Gwangjang Market, often with a bowl of makgeolli.",
  },
];

export const STALL_NAMES: Record<FoodStallId, { ko: string; en: string }> = {
  bunsik: { ko: "분식", en: "Snack bar" },
  hansik: { ko: "한식", en: "Home cooking" },
  sweets: { ko: "간식", en: "Sweets & drinks" },
  cart: { ko: "길거리 음식", en: "Street cart" },
  pocha: { ko: "포장마차", en: "Pojangmacha" },
};

export const foodsAt = (stall: FoodStallId) => FOODS.filter((f) => f.stall === stall);
export const foodIndex = (id: FoodId) => FOODS.findIndex((f) => f.id === id);
/** "₩4,500" */
export const won = (n: number) => `₩${n.toLocaleString("en-US")}`;
/** Tasting this many different foods inks the Street Foodie stamp. */
export const FOODIE_GOAL = 5;
export const tastedCount = (mask: number) => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};
