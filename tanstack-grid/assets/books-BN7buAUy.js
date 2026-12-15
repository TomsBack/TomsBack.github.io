var e=`/** Seeded library catalog rows: the same books on every load. */
export interface Book {
    id: number;
    title: string;
    author: string;
    publisher: string;
    city: string;
    year: number;
    copies: number;
}

const AUTHORS = [
    "Antonín Dvořák",
    "Božena Němcová",
    "Karel Čapek",
    "Jaroslav Hašek",
    "Milan Kundera",
    "Bohumil Hrabal",
    "Václav Havel",
    "Jiří Šlitr",
    "Zdeněk Svěrák",
    "Émile Zola",
    "José Saramago",
    "Gabriel García Márquez",
    "Selma Lagerlöf",
    "Søren Kierkegaard",
    "Jane Austen",
    "Mark Twain",
];
const WORDS = [
    "River",
    "Garden",
    "Letters",
    "Night",
    "Journey",
    "Winter",
    "Story",
    "Clock",
    "Bridge",
    "Mountain",
    "Window",
    "Harbor",
    "Lantern",
    "Orchard",
    "Silence",
    "Village",
];
const PUBLISHERS = ["Odeon", "Argo", "Host", "Penguin", "Vintage", "Albatros", "Paseka"];
const CITIES = ["Praha", "Brno", "Plzeň", "Ostrava", "London", "Lisboa", "Zürich", "Göteborg"];

// mulberry32: a tiny seeded generator.
const seeded = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const makeBooks = (count: number): Book[] => {
    const random = seeded(11);
    const pick = <V>(list: readonly V[]) => list[Math.floor(random() * list.length)];
    const rows = new Array<Book>(count);
    for (let i = 0; i < count; i++) {
        rows[i] = {
            id: i + 1,
            title: \`The \${pick(WORDS)} of the \${pick(WORDS)}\`,
            author: pick(AUTHORS),
            publisher: pick(PUBLISHERS),
            city: pick(CITIES),
            year: 1850 + Math.floor(random() * 175),
            copies: 1 + Math.floor(random() * 40),
        };
    }
    return rows;
};

export const bookId = (book: Book) => String(book.id);
`;export{e as default};