import { beforeEach, describe, expect, it } from 'vitest';
import { forgetPerson, nameFromEmail, readPeople, rememberPerson, renamePerson, setFaceId } from './people';

class MemoryStore {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore();
});

const alex = { userId: 'u-alex', email: 'alex@example.com' };
const blair = { userId: 'u-blair', email: 'blair@example.com' };

describe('people remembered on this device', () => {
  it('starts empty and survives junk in storage', () => {
    expect(readPeople(store)).toEqual([]);
    store.setItem('budget.people.v1', '{not json');
    expect(readPeople(store)).toEqual([]);
    store.setItem('budget.people.v1', JSON.stringify([{ userId: 'x' }, 'nope']));
    expect(readPeople(store)).toEqual([]);
    expect(readPeople(null)).toEqual([]);
  });

  it('remembers someone after sign-in, newest first', () => {
    rememberPerson(alex, store, 1000);
    const people = rememberPerson(blair, store, 2000);
    expect(people.map((p) => p.name)).toEqual(['blair', 'alex']);
    expect(people[0]).toEqual({ ...blair, name: 'blair', faceId: false, lastUsed: 2000 });

    // Signing in again moves them back to the top without duplicating them.
    expect(rememberPerson(alex, store, 3000).map((p) => p.userId)).toEqual(['u-alex', 'u-blair']);
  });

  it('keeps the budget name and Face ID setting across later sign-ins', () => {
    rememberPerson({ ...alex, name: 'Alex' }, store, 1000);
    setFaceId('u-alex', true, store);
    const [person] = rememberPerson(alex, store, 2000);
    expect(person.name).toBe('Alex');
    expect(person.faceId).toBe(true);
  });

  it('renames without reordering', () => {
    rememberPerson(alex, store, 1000);
    rememberPerson(blair, store, 2000);
    const people = renamePerson('u-alex', ' Alex ', store);
    expect(people.map((p) => p.name)).toEqual(['blair', 'Alex']);
    expect(renamePerson('u-nobody', 'X', store)).toEqual(people);
    expect(renamePerson('u-alex', '  ', store)).toEqual(people);
  });

  it('turns Face ID off and forgets people', () => {
    rememberPerson(alex, store, 1000);
    setFaceId('u-alex', true, store);
    expect(setFaceId('u-alex', false, store)[0].faceId).toBe(false);
    expect(forgetPerson('u-alex', store)).toEqual([]);
  });

  it('uses the start of the email as a stand-in name', () => {
    expect(nameFromEmail('sam.lee@example.com')).toBe('sam.lee');
    expect(nameFromEmail('weird')).toBe('weird');
  });
});
