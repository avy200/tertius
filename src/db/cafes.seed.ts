/**
 * Seed menu: real cafes within ~10 minutes' walk of Herald Square (from System Spec).
 * Treated as live-state fixture (`[live-state: not canon]`), never hardcoded into prompts.
 */
export interface CafeSeed {
  id: string;
  name: string;
  address: string;
  crossStreet: string;
  mapsUrl: string;
}

export const HERALD_SQUARE_CAFES: CafeSeed[] = [
  {
    id: "grace-street",
    name: "Grace Street",
    address: "17 W 32nd St, New York, NY 10001",
    crossStreet: "Between Broadway and 5th Ave",
    mapsUrl: "https://maps.google.com/?q=Grace+Street+17+W+32nd+St+New+York+NY",
  },
  {
    id: "cafe-ele",
    name: "Cafe Ele",
    address: "43 W 32nd St, New York, NY 10001",
    crossStreet: "Between Broadway and 5th Ave",
    mapsUrl: "https://maps.google.com/?q=Cafe+Ele+43+W+32nd+St+New+York+NY",
  },
  {
    id: "gregorys-coffee",
    name: "Gregorys Coffee",
    address: "874 6th Ave, New York, NY 10001",
    crossStreet: "At W 31st St",
    mapsUrl: "https://maps.google.com/?q=Gregorys+Coffee+874+6th+Ave+New+York+NY",
  },
  {
    id: "roastown-coffee",
    name: "Roastown Coffee",
    address: "267 W 34th St, New York, NY 10001",
    crossStreet: "Between 7th and 8th Ave",
    mapsUrl: "https://maps.google.com/?q=Roastown+Coffee+267+W+34th+St+New+York+NY",
  },
  {
    id: "culture-espresso",
    name: "Culture Espresso",
    address: "72 W 38th St, New York, NY 10018",
    crossStreet: "At 6th Ave",
    mapsUrl: "https://maps.google.com/?q=Culture+Espresso+72+W+38th+St+New+York+NY",
  },
  {
    id: "paper-coffee",
    name: "Paper Coffee",
    address: "44 W 29th St, New York, NY 10001",
    crossStreet: "Between 6th Ave and Broadway",
    mapsUrl: "https://maps.google.com/?q=Paper+Coffee+44+W+29th+St+New+York+NY",
  },
  {
    id: "stumptown-coffee",
    name: "Stumptown Coffee Roasters",
    address: "18 W 29th St, New York, NY 10001",
    crossStreet: "At Broadway",
    mapsUrl: "https://maps.google.com/?q=Stumptown+Coffee+Roasters+18+W+29th+St+New+York+NY",
  },
  {
    id: "slate-cafe",
    name: "Slate Café",
    address: "121 Madison Ave, New York, NY 10016",
    crossStreet: "Between E 30th and E 31st St",
    mapsUrl: "https://maps.google.com/?q=Slate+Cafe+121+Madison+Ave+New+York+NY",
  },
  {
    id: "felix-roasting-co",
    name: "Felix Roasting Co.",
    address: "450 Park Ave S, New York, NY 10016",
    crossStreet: "At E 30th St",
    mapsUrl: "https://maps.google.com/?q=Felix+Roasting+Co+450+Park+Ave+S+New+York+NY",
  },
  {
    id: "birch-coffee",
    name: "Birch Coffee",
    address: "21 E 27th St, New York, NY 10010",
    crossStreet: "Between Madison and 5th Ave",
    mapsUrl: "https://maps.google.com/?q=Birch+Coffee+21+E+27th+St+New+York+NY",
  },
];
