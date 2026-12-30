type Article = 'o' | 'a' | 'os' | 'as';

/** Cities Portuguese names with an article: "no Rio de Janeiro", "na Madeira". */
const ARTICLES: [RegExp, Article][] = [
  [/^(Cairo|Porto|Recife|Rio de Janeiro|Vaticano|Polo Sul|Atol .+)$/, 'o'],
  [/^(Cidade d.+|Ilha .+|Dominica|Geórgia do Sul|Madeira|Reunião)$/, 'a'],
  [/^Açores$/, 'os'],
  [/^(Bermudas|Galápagos|Ilhas .+)$/, 'as'],
];

const articleOf = (city: string): Article | null =>
  ARTICLES.find(([names]) => names.test(city))?.[1] ?? null;

/**
 * The verb of a sentence about one city, since "Açores entraram":
 * `verbFor('Lisboa', 'entrou', 'entraram')` is "entrou".
 */
export const verbFor = (city: string, singular: string, plural: string): string => {
  const article = articleOf(city);
  return article === 'os' || article === 'as' ? plural : singular;
};

const joined = (alone: string, withArticle: Record<Article, string>) => (city: string) => {
  const article = articleOf(city);
  return `${article ? withArticle[article] : alone} ${city}`;
};

/** "em Lisboa", "no Cairo", "na Cidade do México". */
export const inCity = joined('em', { o: 'no', a: 'na', os: 'nos', as: 'nas' });
export const ofCity = joined('de', { o: 'do', a: 'da', os: 'dos', as: 'das' });
export const toCity = joined('a', { o: 'ao', a: 'à', os: 'aos', as: 'às' });
export const forCity = joined('para', {
  o: 'para o',
  a: 'para a',
  os: 'para os',
  as: 'para as',
});

/** Midnight and one o'clock are singular: "à 01:00", and "às 02:00". */
const isSingular = (time: string) => /^(00|0?1):/.test(time);

export const atTime = (time: string): string => `${isSingular(time) ? 'à' : 'às'} ${time}`;
export const fromTime = (time: string): string => `${isSingular(time) ? 'da' : 'das'} ${time}`;
export const theTime = (time: string): string => `${isSingular(time) ? 'a' : 'as'} ${time}`;

export const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
