import type {
  CalendarEvent,
  Category,
  Item,
  Person,
  Tag,
  TopTierRow,
} from '../types/models';
import { offsetIsoDate } from '../utils/date';

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

const THUMB_CERAMIC_MUG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <rect width="640" height="480" fill="#141418"/>
  <rect x="24" y="24" width="592" height="432" rx="12" fill="#18181D" stroke="#27272A"/>
  <ellipse cx="305" cy="348" rx="110" ry="18" fill="#0B0B0E" opacity="0.65"/>
  <path d="M225 186 C225 174 235 166 248 166 H362 C375 166 385 174 385 186 V306 C385 332 362 346 305 346 C248 346 225 332 225 306 Z" fill="#C9B29B"/>
  <path d="M225 224 C252 238 286 228 318 238 C345 246 368 236 385 228 V306 C385 332 362 346 305 346 C248 346 225 332 225 306 Z" fill="#A68B72"/>
  <ellipse cx="305" cy="176" rx="80" ry="16" fill="#E1D1BF"/>
  <ellipse cx="305" cy="176" rx="64" ry="11" fill="#3B2A1E"/>
  <path d="M385 204 H414 C432 204 444 218 444 240 C444 264 432 280 412 280 H385" stroke="#C9B29B" stroke-width="18" stroke-linecap="round"/>
  <path d="M286 138 C280 124 294 114 288 100" stroke="#71717A" stroke-width="3" stroke-linecap="round"/>
  <path d="M312 132 C306 118 320 108 314 94" stroke="#84CC16" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
  <path d="M336 140 C330 128 342 118 336 106" stroke="#71717A" stroke-width="3" stroke-linecap="round"/>
</svg>
`);

const THUMB_CERAMIC_GLAZE_DETAIL = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <rect width="640" height="480" fill="#141418"/>
  <rect x="24" y="24" width="592" height="432" rx="12" fill="#1B1917" stroke="#27272A"/>
  <circle cx="320" cy="240" r="132" fill="#C9B29B" stroke="#E1D1BF" stroke-width="14"/>
  <circle cx="320" cy="240" r="98" fill="#A68B72"/>
  <circle cx="285" cy="210" r="6" fill="#3F3F46" opacity="0.45"/>
  <circle cx="350" cy="260" r="8" fill="#3F3F46" opacity="0.35"/>
  <circle cx="315" cy="290" r="5" fill="#3F3F46" opacity="0.4"/>
  <path d="M240 240 A80 80 0 0 1 384 192" stroke="#FAFAFA" stroke-width="3" stroke-linecap="round" opacity="0.3"/>
</svg>
`);

const THUMB_SILK_SCARF = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <rect width="640" height="480" fill="#141418"/>
  <rect x="24" y="24" width="592" height="432" rx="12" fill="#171917" stroke="#27272A"/>
  <path d="M168 336 C210 218 278 134 398 122 C448 118 476 146 472 184 C466 244 394 274 342 308 C294 340 250 370 198 364 C174 360 160 352 168 336 Z" fill="#4D6635"/>
  <path d="M196 346 C236 250 302 180 414 166 C452 162 466 184 454 212 C432 260 368 292 316 322 C276 346 238 364 196 346 Z" fill="#658344"/>
  <path d="M242 292 C288 242 350 206 422 198" stroke="#84CC16" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
  <path d="M214 328 C272 284 334 252 396 238" stroke="#A3B986" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
  <circle cx="430" cy="154" r="6" fill="#D9E7C5" opacity="0.65"/>
</svg>
`);

const THUMB_DRIP_COFFEE = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <rect width="640" height="480" fill="#141418"/>
  <rect x="24" y="24" width="592" height="432" rx="12" fill="#191614" stroke="#27272A"/>
  <rect x="228" y="110" width="184" height="256" rx="10" fill="#231E1B" stroke="#3F3F46" stroke-width="2"/>
  <rect x="248" y="150" width="144" height="128" rx="6" fill="#E8DFD1"/>
  <rect x="264" y="170" width="66" height="8" rx="2" fill="#18181C"/>
  <rect x="264" y="188" width="108" height="5" rx="2" fill="#71717A"/>
  <rect x="264" y="200" width="88" height="5" rx="2" fill="#71717A"/>
  <circle cx="354" cy="236" r="22" fill="#84CC16" opacity="0.22"/>
  <circle cx="354" cy="236" r="11" fill="#84CC16"/>
  <path d="M264 246 H318" stroke="#B45309" stroke-width="4" stroke-linecap="round"/>
  <rect x="228" y="128" width="184" height="2" fill="#3F3F46"/>
  <path d="M262 322 C262 308 278 300 290 310 C302 320 294 338 280 338 C268 338 262 330 262 322 Z" fill="#6F4E37"/>
  <path d="M268 313 C276 320 282 328 286 335" stroke="#231E1B" stroke-width="2"/>
</svg>
`);

const THUMB_BOOK_MISTO = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <rect width="640" height="480" fill="#141418"/>
  <rect x="24" y="24" width="592" height="432" rx="12" fill="#16171C" stroke="#27272A"/>
  <rect x="222" y="96" width="196" height="288" rx="6" fill="#1F242D" stroke="#3F3F46" stroke-width="2"/>
  <rect x="222" y="96" width="24" height="288" rx="4" fill="#14181F"/>
  <rect x="264" y="132" width="128" height="128" rx="4" fill="#2A313D"/>
  <path d="M280 244 V184 H304 V244 M314 244 V160 H342 V244 M350 244 V198 H376 V244" stroke="#84CC16" stroke-width="2.5" stroke-linejoin="round"/>
  <circle cx="360" cy="156" r="10" fill="#E4E4E7" opacity="0.85"/>
  <rect x="264" y="284" width="96" height="10" rx="2" fill="#FAFAFA"/>
  <rect x="264" y="304" width="124" height="5" rx="2" fill="#A1A1AA"/>
  <rect x="264" y="318" width="84" height="5" rx="2" fill="#71717A"/>
</svg>
`);

const THUMB_WATERCOLOR_SET = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <rect width="640" height="480" fill="#141418"/>
  <rect x="24" y="24" width="592" height="432" rx="12" fill="#18181C" stroke="#27272A"/>
  <rect x="150" y="136" width="340" height="208" rx="12" fill="#232329" stroke="#3F3F46" stroke-width="2"/>
  <rect x="172" y="160" width="44" height="68" rx="4" fill="#E11D48"/>
  <rect x="224" y="160" width="44" height="68" rx="4" fill="#F59E0B"/>
  <rect x="276" y="160" width="44" height="68" rx="4" fill="#84CC16"/>
  <rect x="328" y="160" width="44" height="68" rx="4" fill="#14B8A6"/>
  <rect x="380" y="160" width="44" height="68" rx="4" fill="#3B82F6"/>
  <rect x="432" y="160" width="36" height="68" rx="4" fill="#8B5CF6"/>
  <rect x="172" y="244" width="44" height="68" rx="4" fill="#B45309"/>
  <rect x="224" y="244" width="44" height="68" rx="4" fill="#65A30D"/>
  <rect x="276" y="244" width="44" height="68" rx="4" fill="#0F766E"/>
  <rect x="328" y="244" width="44" height="68" rx="4" fill="#1D4ED8"/>
  <rect x="380" y="244" width="44" height="68" rx="4" fill="#52525B"/>
  <rect x="432" y="244" width="36" height="68" rx="4" fill="#E4E4E7"/>
</svg>
`);

const THUMB_TABOO_PERFUME = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <rect width="640" height="480" fill="#141418"/>
  <rect x="24" y="24" width="592" height="432" rx="12" fill="#1A1416" stroke="#3F2429"/>
  <rect x="284" y="118" width="72" height="42" rx="4" fill="#2A1D21" stroke="#523038" stroke-width="2"/>
  <rect x="298" y="160" width="44" height="22" fill="#3A252B"/>
  <rect x="230" y="182" width="180" height="178" rx="16" fill="#24181B" stroke="#F43F5E" stroke-opacity="0.45" stroke-width="2"/>
  <rect x="262" y="226" width="116" height="82" rx="6" fill="#141012" stroke="#3F2429"/>
  <path d="M294 252 L346 286 M346 252 L294 286" stroke="#F43F5E" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
</svg>
`);

export interface SeedPayload {
  people: Person[];
  categories: Category[];
  tags: Tag[];
  items: Item[];
  topRows: TopTierRow[];
  calendarEvents: CalendarEvent[];
}

export function createSeedData(): SeedPayload {
  const now = Date.now();
  const day = 86_400_000;

  const demoPersonId = 'person_demo_seed';

  const catGiftsId = 'cat_gifts_seed';
  const catGiftsIdeasId = 'cat_gifts_ideas_seed';
  const catGiftsGiftedId = 'cat_gifts_gifted_seed';
  const catFoodCoffeeId = 'cat_food_coffee_seed';
  const catBooksMoviesId = 'cat_books_movies_seed';
  const catHobbiesId = 'cat_hobbies_seed';
  const catStyleId = 'cat_style_seed';

  const tagBirthdayId = 'tag_birthday_seed';
  const tagHandmadeId = 'tag_handmade_seed';
  const tagDailyJoyId = 'tag_daily_joy_seed';
  const tagCozyId = 'tag_cozy_seed';
  const tagNoGiftId = 'tag_no_gift_seed';

  const people: Person[] = [
    {
      id: demoPersonId,
      name: 'Олена',
      birthday: '1997-05-14',
      avatarColor: '#84CC16',
      bioNote:
        'Любить камерні книгарні на Подолі, авторську кераміку, світлу фільтр-каву та ранкові прогулянки з блокнотом.',
      quickInfo: [
        { id: 'qi_1', label: 'Каблучка', value: '16.5' },
        { id: 'qi_2', label: 'Одяг', value: 'S (36)' },
        { id: 'qi_3', label: 'Кава', value: 'Флет-вайт на вівсяному' },
        { id: 'qi_4', label: 'Квіти', value: 'Білі півонії, евкаліпт' },
        { id: 'qi_5', label: 'Алергія', value: 'Мед та фундук' },
      ],
      createdAt: now - 10 * day,
      updatedAt: now - day,
    },
  ];

  const categories: Category[] = [
    {
      id: catGiftsId,
      personId: demoPersonId,
      name: 'Подарунки',
      parentId: null,
      template: 'standard',
      pinned: true,
      order: 0,
      createdAt: now - 10 * day,
      updatedAt: now - 10 * day,
    },
    {
      id: catGiftsIdeasId,
      personId: demoPersonId,
      name: 'Ідеї',
      parentId: catGiftsId,
      template: 'standard',
      pinned: false,
      order: 1,
      createdAt: now - 10 * day,
      updatedAt: now - 10 * day,
    },
    {
      id: catGiftsGiftedId,
      personId: demoPersonId,
      name: 'Вже подаровано',
      parentId: catGiftsId,
      template: 'standard',
      pinned: false,
      order: 2,
      createdAt: now - 10 * day,
      updatedAt: now - 10 * day,
    },
    {
      id: catFoodCoffeeId,
      personId: demoPersonId,
      name: 'Їжа та кава',
      parentId: null,
      template: 'standard',
      pinned: true,
      order: 3,
      createdAt: now - 9 * day,
      updatedAt: now - 9 * day,
    },
    {
      id: catBooksMoviesId,
      personId: demoPersonId,
      name: 'Фільми й книги',
      parentId: null,
      template: 'tops',
      pinned: false,
      order: 4,
      createdAt: now - 8 * day,
      updatedAt: now - 8 * day,
    },
    {
      id: catHobbiesId,
      personId: demoPersonId,
      name: 'Хобі',
      parentId: null,
      template: 'standard',
      pinned: false,
      order: 5,
      createdAt: now - 7 * day,
      updatedAt: now - 7 * day,
    },
    {
      id: catStyleId,
      personId: demoPersonId,
      name: 'Стиль',
      parentId: null,
      template: 'standard',
      pinned: false,
      order: 6,
      createdAt: now - 6 * day,
      updatedAt: now - 6 * day,
    },
  ];

  const tags: Tag[] = [
    {
      id: tagBirthdayId,
      personId: demoPersonId,
      name: 'На ДН',
      color: '#84CC16',
      createdAt: now - 10 * day,
    },
    {
      id: tagHandmadeId,
      personId: demoPersonId,
      name: 'Ручна робота',
      color: '#F59E0B',
      createdAt: now - 9 * day,
    },
    {
      id: tagDailyJoyId,
      personId: demoPersonId,
      name: 'Дрібниця без приводу',
      color: '#38BDF8',
      createdAt: now - 8 * day,
    },
    {
      id: tagCozyId,
      personId: demoPersonId,
      name: 'Затишок',
      color: '#14B8A6',
      createdAt: now - 7 * day,
    },
    {
      id: tagNoGiftId,
      personId: demoPersonId,
      name: 'Не дарувати',
      color: '#F43F5E',
      createdAt: now - 6 * day,
    },
  ];

  const items: Item[] = [
    {
      id: 'item_ceramic_mug_seed',
      personId: demoPersonId,
      categoryId: catGiftsIdeasId,
      title: 'Керамічна чашка з матовою глазур’ю',
      note: 'Сподобалася в локальній майстерні — тепла пісочна фактура, зручна широка ручка, об’єм близько 280 мл.',
      imageDataUrl: THUMB_CERAMIC_MUG,
      images: [
        {
          id: 'img_mug_1',
          dataUrl: THUMB_CERAMIC_MUG,
          description:
            'Пісочна матова глазур, ручна ліпка (280 мл). Каталог майстерні: https://example.com/ceramic-studio',
        },
        {
          id: 'img_mug_2',
          dataUrl: THUMB_CERAMIC_GLAZE_DETAIL,
          description: 'Фактура крапчастої глини зблизька — саме теплий беж, без глянцю.',
        },
      ],
      links: [
        {
          id: 'lnk_mug_1',
          url: 'https://example.com/ceramic-studio',
          label: 'Каталог кераміки',
        },
      ],
      loveLevel: 5,
      fireLevel: 4,
      isTaboo: false,
      isMaybe: false,
      price: '1 150 ₴',
      isOwned: false,
      mentionedDate: '2026-11-28',
      tagIds: [tagBirthdayId, tagHandmadeId, tagCozyId],
      createdAt: now - 5 * day,
      updatedAt: now - 1 * day,
    },
    {
      id: 'item_silk_scarf_seed',
      personId: demoPersonId,
      categoryId: catGiftsGiftedId,
      title: 'Шовкова хустка оливкового відтінку',
      note: 'Подарували минулої весни — ідеально пасує до бежевого тренча і часто бере із собою у поїздки.',
      imageDataUrl: THUMB_SILK_SCARF,
      images: [
        {
          id: 'img_scarf_1',
          dataUrl: THUMB_SILK_SCARF,
          description: 'Натуральний шовк 70×70 см, приглушений оливковий колір.',
        },
      ],
      links: [],
      loveLevel: 5,
      fireLevel: 0,
      isTaboo: false,
      isMaybe: false,
      price: '2 400 ₴',
      isOwned: true,
      mentionedDate: '2026-05-14',
      tagIds: [tagBirthdayId],
      createdAt: now - 4 * day,
      updatedAt: now - 2 * day,
    },
    {
      id: 'item_drip_coffee_seed',
      personId: demoPersonId,
      categoryId: catFoodCoffeeId,
      title: 'Дріп-кава Ефіопія Гуджі (світла обсмажка)',
      note: 'Улюблений профіль — квіткові та цитрусові ноти без гіркоти. Зручно брати в дорогу або в офіс.',
      imageDataUrl: THUMB_DRIP_COFFEE,
      images: [
        {
          id: 'img_coffee_1',
          dataUrl: THUMB_DRIP_COFFEE,
          description: 'Упаковка на 10 дріпів. Світла обсмажка під фільтр.',
        },
      ],
      links: [],
      loveLevel: 4,
      fireLevel: 3,
      isTaboo: false,
      isMaybe: false,
      price: '420 ₴',
      isOwned: false,
      mentionedDate: '2026-12-01',
      tagIds: [tagDailyJoyId],
      createdAt: now - 3 * day,
      updatedAt: now - 3 * day,
    },
    {
      id: 'item_book_misto_seed',
      personId: demoPersonId,
      categoryId: catBooksMoviesId,
      title: '«Місто» Валер’яна Підмогильного (колекційне видання)',
      note: 'Хотіла перечитати у твердій палітурці з графічними ілюстраціями Києва 20-х років.',
      imageDataUrl: THUMB_BOOK_MISTO,
      images: [
        {
          id: 'img_book_1',
          dataUrl: THUMB_BOOK_MISTO,
          description: 'Тверда тканинна обкладинка, кремовий папір.',
        },
      ],
      links: [],
      loveLevel: 4,
      fireLevel: 2,
      isTaboo: false,
      isMaybe: false,
      price: '680 ₴',
      isOwned: false,
      mentionedDate: '2026-11-22',
      tagIds: [tagCozyId],
      createdAt: now - 2 * day,
      updatedAt: now - 4 * day,
    },
    {
      id: 'item_watercolor_set_seed',
      personId: demoPersonId,
      categoryId: catHobbiesId,
      title: 'Дорожній набір акварелі в металевому пеналі',
      note: 'Компактний сет на 12 базових кольорів для швидких акварельних скетчів у парку на вихідних.',
      imageDataUrl: THUMB_WATERCOLOR_SET,
      images: [
        {
          id: 'img_water_1',
          dataUrl: THUMB_WATERCOLOR_SET,
          description: 'Металевий пенал на 12 кювет, вбудована палітра для змішування.',
        },
      ],
      links: [],
      loveLevel: 3,
      fireLevel: 2,
      isTaboo: false,
      isMaybe: true,
      price: '1 450 ₴',
      isOwned: false,
      mentionedDate: '2026-11-19',
      tagIds: [tagBirthdayId],
      createdAt: now - 1 * day,
      updatedAt: now - 5 * day,
    },
    {
      id: 'item_taboo_perfume_seed',
      personId: demoPersonId,
      categoryId: catStyleId,
      title: 'Парфуми з важким солодким ванільним шлейфом',
      note: 'Згадувала, що від інтенсивних гурманських та ванільних ароматів швидко болить голова — надає перевагу легким деревним і цитрусовим нотам.',
      imageDataUrl: THUMB_TABOO_PERFUME,
      images: [
        {
          id: 'img_taboo_1',
          dataUrl: THUMB_TABOO_PERFUME,
          description: 'Важливо уникати солодких ванільно-карамельних композицій.',
        },
      ],
      links: [],
      loveLevel: 0,
      fireLevel: 0,
      isTaboo: true,
      isMaybe: false,
      isOwned: false,
      mentionedDate: '2026-11-10',
      tagIds: [tagNoGiftId],
      createdAt: now - 6 * day,
      updatedAt: now - 6 * day,
    },
  ];

  const topRows: TopTierRow[] = [
    {
      id: 'top_row_hot_seed',
      personId: demoPersonId,
      categoryId: null,
      title: 'Горить зараз',
      color: '#F97316',
      order: 0,
      itemIds: ['item_ceramic_mug_seed'],
      createdAt: now - 5 * day,
      updatedAt: now - 1 * day,
    },
    {
      id: 'top_row_want_seed',
      personId: demoPersonId,
      categoryId: null,
      title: 'Дуже хочеться',
      color: '#84CC16',
      order: 1,
      itemIds: ['item_drip_coffee_seed', 'item_book_misto_seed'],
      createdAt: now - 4 * day,
      updatedAt: now - 2 * day,
    },
    {
      id: 'top_row_later_seed',
      personId: demoPersonId,
      categoryId: null,
      title: 'На потім',
      color: '#38BDF8',
      order: 2,
      itemIds: ['item_watercolor_set_seed'],
      createdAt: now - 3 * day,
      updatedAt: now - 3 * day,
    },
    {
      id: 'top_row_books_fav_seed',
      personId: demoPersonId,
      categoryId: catBooksMoviesId,
      title: 'Улюблені',
      color: '#84CC16',
      order: 0,
      itemIds: ['item_book_misto_seed'],
      createdAt: now - 3 * day,
      updatedAt: now - 2 * day,
    },
    {
      id: 'top_row_books_next_seed',
      personId: demoPersonId,
      categoryId: catBooksMoviesId,
      title: 'У планах переглянути / прочитати',
      color: '#A855F7',
      order: 1,
      itemIds: [],
      createdAt: now - 2 * day,
      updatedAt: now - 2 * day,
    },
  ];

  const calendarEvents: CalendarEvent[] = [
    {
      id: 'cal_podil_coffee_seed',
      personId: demoPersonId,
      date: offsetIsoDate(2),
      title: 'Ранкова кава та книгарня на Подолі',
      description:
        'Домовилися зайти за свіжою фільтр-кавою й подивитися нове колекційне видання «Міста». Можна захопити пачку дріпів як маленький сюрприз.',
      importance: 4,
      locationName: 'Книгарня «Сенс» на Хрещатику',
      locationUrl: 'https://maps.google.com/?q=Sens+Bookstore+Kyiv',
      repeatYearly: false,
      reminderDays: [7, 3, 2, 1, 0],
      images: [
        {
          id: 'cal_img_1',
          dataUrl: THUMB_DRIP_COFFEE,
          description: 'Дріп-кава Ефіопія Гуджі — ідея невеликого подарунка до зустрічі.',
        },
      ],
      tagIds: [tagDailyJoyId, tagCozyId],
      linkedItemIds: ['item_drip_coffee_seed', 'item_book_misto_seed'],
      createdAt: now - 3 * day,
      updatedAt: now - day,
    },
    {
      id: 'cal_ceramic_fair_seed',
      personId: demoPersonId,
      date: offsetIsoDate(5),
      title: 'Маркет локальної кераміки',
      description:
        'Виставка українських керамістів вихідного дня — чудова нагода підібрати матову пісочну чашку ручної роботи.',
      importance: 4,
      locationName: 'Галерея «Лавра», Київ',
      locationUrl: 'https://maps.google.com/?q=Lavra+Gallery+Kyiv',
      repeatYearly: false,
      reminderDays: [7, 3, 2, 1],
      images: [
        {
          id: 'cal_img_2',
          dataUrl: THUMB_CERAMIC_MUG,
          description: 'Референс матової глазурі. Деталі: https://example.com/ceramic-studio',
        },
      ],
      tagIds: [tagHandmadeId],
      linkedItemIds: ['item_ceramic_mug_seed'],
      createdAt: now - 2 * day,
      updatedAt: now - day,
    },
    {
      id: 'cal_anniversary_seed',
      personId: demoPersonId,
      date: '2024-09-18',
      title: 'Річниця знайомства',
      description:
        'Перша прогулянка вечірнім Києвом і затишна вечеря з білим вином. Щорічна особлива дата.',
      importance: 5,
      locationName: 'Ботанічний сад ім. Гришка',
      repeatYearly: true,
      reminderDays: [7, 3, 2, 1, 0],
      images: [
        {
          id: 'cal_img_3',
          dataUrl: THUMB_SILK_SCARF,
          description: 'Спогад з минулого святкування.',
        },
      ],
      tagIds: [tagCozyId],
      linkedItemIds: ['item_silk_scarf_seed'],
      createdAt: now - 6 * day,
      updatedAt: now - 2 * day,
    },
  ];

  return { people, categories, tags, items, topRows, calendarEvents };
}
