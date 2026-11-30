/**
 * What the Korea visitors and plaza people say (core/koreaVisitors,
 * core/koreaPlaza). Kept apart from their walking data so it loads with the
 * conversation writer (core/npcConversation), not the engine chunk.
 */
export const KOREA_LINES: Readonly<Record<string, readonly string[]>> = {
  "palace-guide": [
      "Welcome to Gyeongbokgung. It was built in 1395, three years after the Joseon dynasty began.",
      "Gwanghwamun is its main gate. The palace burned down in 1592 and was rebuilt in the 1860s.",
      "See the colours under the eaves? That painting is called dancheong. It protects the wood and marks an important building.",
    ],
  "hall-docent": [
      "This hall is modelled on Geunjeongjeon, the throne hall of Gyeongbokgung.",
      "Coronations and state ceremonies were held there. Officials lined up in the courtyard by rank.",
      "The little pavilion on the pond is Hyangwonjeong. Its name means the pavilion of far-reaching fragrance.",
    ],
  "hanok-grandmother": [
      "I grew up in a house just like these. A hanok stays cool in summer and warm in winter.",
      "The floor heating is called ondol. Heat from the kitchen fire runs under the stone floor.",
      "Bukchon sits between Gyeongbokgung and Changdeokgung. Many of these homes are about a hundred years old.",
    ],
  "astronomy-student": [
      "This is Cheomseongdae. It was built in the 7th century, during Queen Seondeok's reign in Silla.",
      "It's one of the oldest surviving astronomical observatories in East Asia. The real one stands in Gyeongju.",
      "It's made of about 362 stones. Some say that matches the days in a lunar year.",
    ],
  "city-wall-walker": [
      "Sungnyemun was the south gate of Seoul's old city wall. It was completed in 1398.",
      "Most people call it Namdaemun, the Great South Gate.",
      "It was badly damaged by a fire in 2008 and reopened in 2013 after a careful restoration.",
    ],
  "temple-visitor": [
      "This pagoda is modelled on Seokgatap at Bulguksa, a temple in Gyeongju. The original dates to the 8th century.",
      "Restorers found a printed Buddhist sutra inside it, one of the oldest surviving woodblock prints in the world.",
      "Its neighbour at Bulguksa is Dabotap. One is plain and calm, the other richly carved.",
    ],
  "tower-fan": [
      "N Seoul Tower sits on Namsan, right in the middle of the city. It opened to the public in 1980.",
      "Couples leave love locks on the fences up top. There are thousands of them.",
      "I always come here before a concert. The view calms me down.",
    ],
  "architecture-student": [
      "That curved building is modelled on Dongdaemun Design Plaza by Zaha Hadid. It opened in 2014.",
      "There's hardly a straight line on it. Its skin is tens of thousands of aluminium panels.",
      "The tall one up on the hill is like Lotte World Tower: 555 metres, the tallest building in Korea.",
    ],
  "plaza-tourist": ["One more. The statue's head keeps getting cut off."],
  "dog-walker": ["He knows every lamp post on this square."],
  "plaza-office-worker": ["Ten minutes of sun, then back upstairs."],
  "busker": ["Buckets carry further than you'd think."],
  "school-trip-a": ["There's a quiz on the statue later. He made Hangul!"],
  "school-trip-b": ["Can we see the fountain next?"],
  "janggi-cho": ["Cho moves first. He always forgets that."],
  "janggi-han": ["Watch the chariot. Everyone watches the general and loses to the chariot."],
  "pigeon-grandmother": ["Just a little rice. They know my coat by now."],
  "yard-walker": ["Ten laps before breakfast. The machines are for after."],
  "yard-retiree": ["The shoulder wheel. Twenty turns each way, every morning, for my frozen shoulder."],
};
