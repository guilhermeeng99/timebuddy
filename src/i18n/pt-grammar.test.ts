import { describe, expect, it } from 'vitest';
import { cities } from '../cities/catalog';
import { ptBR } from './pt-BR';
import { atTime, forCity, fromTime, inCity, ofCity, theTime, toCity } from './pt-grammar';

describe('cities in a Portuguese sentence', () => {
  it.each([
    ['Lisboa', 'em Lisboa', 'de Lisboa', 'a Lisboa', 'para Lisboa'],
    [
      'Rio de Janeiro',
      'no Rio de Janeiro',
      'do Rio de Janeiro',
      'ao Rio de Janeiro',
      'para o Rio de Janeiro',
    ],
    [
      'Cidade do México',
      'na Cidade do México',
      'da Cidade do México',
      'à Cidade do México',
      'para a Cidade do México',
    ],
    ['Açores', 'nos Açores', 'dos Açores', 'aos Açores', 'para os Açores'],
    ['Ilhas Cocos', 'nas Ilhas Cocos', 'das Ilhas Cocos', 'às Ilhas Cocos', 'para as Ilhas Cocos'],
  ])('%s', (city, ...forms) => {
    expect([inCity(city), ofCity(city), toCity(city), forCity(city)]).toEqual(forms);
  });

  it('gives an article to the names that ask for one, and to no other', () => {
    const names = cities.map(({ name, pt }) => pt ?? name);
    const withArticle = names.filter((name) => !inCity(name).startsWith('em '));
    expect(withArticle).toEqual(expect.arrayContaining(['Cairo', 'Madeira', 'Reunião']));
    const isPlace = (name: string) => /^(Cidade|Ilhas?) /.test(name);
    expect(names.filter(isPlace).filter((name) => !withArticle.includes(name))).toEqual([]);
    expect(withArticle).not.toContain('Porto Alegre');
    expect(withArticle).not.toContain('Rio Branco');
  });
});

describe('hours in a Portuguese sentence', () => {
  it('are singular at midnight and at one', () => {
    expect(
      ['00:30', '01:00', '1:00 PM', '02:00', '10:00', '11:15', '12:30 AM'].map(atTime),
    ).toEqual([
      'à 00:30',
      'à 01:00',
      'à 1:00 PM',
      'às 02:00',
      'às 10:00',
      'às 11:15',
      'às 12:30 AM',
    ]);
    expect(fromTime('01:00')).toBe('da 01:00');
    expect(theTime('01:30')).toBe('a 01:30');
  });

  it('make a whole sentence', () => {
    expect(ptBR.summary.works('01:00', 'Cairo')).toBe('À 01:00 no Cairo, dá para falar com todos.');
    expect(ptBR.summary.fails('15:00', 'São Paulo', ['Ana', 'Tóquio'])).toBe(
      'Às 15:00 em São Paulo, fora do expediente: Ana e Tóquio.',
    );
  });
});
