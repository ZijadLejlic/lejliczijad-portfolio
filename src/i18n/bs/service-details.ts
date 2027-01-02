import type { CollectionEntry } from 'astro:content';
import type { SERVICE_COPY } from '@/layouts/service';
import type { Translation } from '@/lib/i18n';

type Service = CollectionEntry<'services'>['data'];
type Detail = Pick<
  Service,
  'title' | 'h1' | 'summary' | 'deliverables' | 'audience' | 'process' | 'faq' | 'seo'
> & {
  intro: string[];
  links: { href: string; label: string }[];
};
export const SERVICE_COPY_BS: Translation<typeof SERVICE_COPY> = {
  eyebrow: 'Usluge',
  deliverablesTitle: 'Šta dobijate',
  audienceTitle: 'Kome je namijenjeno',
  processTitle: 'Kako radimo',
  videosTitle: 'Primjeri videa',
  projectsTitle: 'Relevantni projekti',
  techTitle: 'Tehnologije',
  priceTitle: 'Cijena i rok',
  priceFallback: 'Svaki projekat je drugačiji. Zakažite poziv i poslat ću vam ponudu.',
  priceNote:
    'Ovo je procjena, ne ponuda. Konačnu cijenu dobijate nakon uvodnog razgovora i dogovora o obimu.',
  priceLink: 'Izračunajte okvirnu cijenu',
  faqTitle: 'Česta pitanja',
  cta: {
    title: 'Spremni za razgovor o projektu?',
    text: 'Recite mi šta želite napraviti. Odgovaram u roku od jednog radnog dana.',
    book: { label: 'Zakažite poziv', href: '/contact' },
    estimate: { label: 'Procjena cijene', href: '/estimate' },
  },
};
export const SERVICE_DETAILS_BS = {
  'web-app-development': {
    title: 'Izrada web aplikacija po mjeri',
    h1: 'Web aplikacije po mjeri za firme koje su prerasle Excel',
    summary:
      'Dizajniram i razvijam web aplikacije koje zamjenjuju ručne administrativne poslove, od prvog MVP-a do sistema koji vaš tim koristi svaki dan.',
    intro: [
      'Mnoge male firme rade s tabelama, papirom i porukama. To funkcioniše dok se evidencije ne izgube, dvije osobe ne izmijene isti fajl ili niko više nema pregled cijelog poslovanja.',
      'Razvijam web aplikacije koje sve to povezuju u jedan sistem. U poliklinici Avicena to je značilo prelazak kartona pacijenata, termina i laboratorijskih naloga s papira u jednu aplikaciju.',
      'Kao samostalni full-stack programer, s vama razgovaram direktno od prvog poziva do objave.',
    ],
    links: [
      { href: '/work/avicena', label: 'Sistem za Avicenu' },
      { href: '/services/website-development', label: 'Izrada javnih web stranica' },
    ],
    deliverables: [
      'Funkcionalna aplikacija prema vašem procesu, ne šablonu',
      'Pristup prema ulogama korisnika',
      'Sigurna baza podataka s evidencijom izmjena',
      'PDF izvještaji i izvozi za štampu ili slanje',
      'Produkcijski sistem s kodom u vašem repozitoriju',
      'Kratke upute za korištenje, održavanje i buduće izmjene',
    ],
    audience: [
      'Poliklinike, prodavnice i uslužne firme koje koriste tabele i papir',
      'Osnivači kojima treba MVP za stvarne korisnike',
      'Timovi koji su prerasli prvu verziju internog alata',
      'Firme iz inostranstva koje žele direktnu komunikaciju na engleskom',
    ],
    process: [
      {
        title: 'Definišemo problem',
        description:
          'Razgovaramo o procesu, korisnicima i problemima. Dobijate pisani plan prve verzije i onoga što čeka.',
      },
      {
        title: 'Modeliramo podatke i uloge',
        description: 'Prije ekrana dogovaramo šta se čuva i ko može vidjeti ili mijenjati podatke.',
      },
      {
        title: 'Razvoj u manjim koracima',
        description:
          'Vidite funkcionalan softver tokom razvoja. Svaki korak testiram prije sljedećeg.',
      },
      {
        title: 'Objava i predaja',
        description:
          'Objavljujem aplikaciju, prenosim podatke i obučavam tim. Kod i računi ostaju vaši.',
      },
    ],
    faq: [
      {
        q: 'Koliko košta web aplikacija po mjeri?',
        a: 'Web aplikacije počinju od 3.000 €. Broj uloga, integracija i izvještaja najviše utiče na cijenu. Kalkulator daje raspon, a nakon razgovora šaljem pisanu ponudu.',
      },
      {
        q: 'Koliko traje razvoj?',
        a: 'Zavisi od obima. Prva verzija je manja kako bi je tim mogao ranije koristiti, a ostatak dodajemo u koracima. Rok dobijate uz ponudu.',
      },
      {
        q: 'Koje tehnologije koristite?',
        a: 'Najčešće Next.js, React i TypeScript te Supabase (PostgreSQL). Aplikacija može biti u cloudu ili na vašem serveru. Biram održavane alate kako drugi programer ne bi morao pisati sve iznova.',
      },
      {
        q: 'Ko je vlasnik koda?',
        a: 'Vi. Kod je u vašem repozitoriju, a hosting računi su na vaše ime.',
      },
      {
        q: 'Nudite li podršku nakon objave?',
        a: 'Da. Ispravljam greške u svom radu i nove funkcije razvijam kao zasebne manje projekte. Opciono održavanje počinje od 100 € mjesečno.',
      },
      {
        q: 'Radite li s klijentima iz drugih zemalja?',
        a: 'Da. Radim na engleskom, prilagođavam se vašim terminima i šaljem kratke pisane izvještaje.',
      },
    ],
    seo: {
      title: 'Izrada web aplikacija po mjeri | Zijad Lejlić',
      description:
        'Izrada poslovnih web aplikacija i MVP-a po mjeri za poliklinike i male firme. Next.js, TypeScript i Supabase, uz direktnu saradnju s programerom.',
      keywords: [
        'izrada web aplikacija po mjeri',
        'poslovne web aplikacije',
        'razvoj MVP aplikacija',
      ],
    },
  },
  'website-development': {
    title: 'Izrada web stranica',
    h1: 'Izrada web stranica za firme',
    summary:
      'Izrađujem brze poslovne web stranice prilagođene pretraživačima, od jedne prodajne stranice do sajta s više podstranica, uz podršku nakon objave.',
    intro: [
      'Web stranica je često prvo mjesto na kojem kupac odlučuje može li vam vjerovati. Ako je spora, zastarjela ili sakriva kontakt, kupac odlazi.',
      'Izrađujem stranice koje se brzo učitavaju, jasno čitaju i pokazuju sljedeći korak. Radite direktno sa mnom, a odluke objašnjavam jednostavnim jezikom. 3D portret na početnoj stranici također je moj rad.',
    ],
    links: [
      { href: '/lab/face-scan-explained', label: 'Kako sam napravio 3D portret' },
      { href: '/services/seo', label: 'Tehnički SEO' },
      { href: '/services/web-app-development', label: 'Izrada web aplikacija' },
    ],
    deliverables: [
      'Dizajn po mjeri, prilagođen mobitelu, tabletu i desktopu',
      'Jasna struktura stranica, metapodaci i strukturirani podaci',
      'Kontakt forma ili forma za ponudu koja šalje upite na email',
      'Brzo učitavanje i provjera brzine i pristupačnosti prije objave',
      'Analitika bez banera za kolačiće gdje je moguće',
      'Podešavanje hostinga i domene te upute za korištenje',
    ],
    audience: [
      'Male firme kojima treba profesionalna stranica za privlačenje kupaca',
      'Firme koje zamjenjuju staru ili sporu stranicu',
      'Osnivači kojima treba stranica prije nego što proizvod bude spreman',
      'Timovi iz drugih zemalja koji žele jednog programera i komunikaciju na engleskom',
    ],
    process: [
      {
        title: 'Uvodni razgovor',
        description:
          'Razgovaramo o firmi, kupcima i ciljevima. Dobijate definisan obim i pisanu ponudu.',
      },
      {
        title: 'Struktura i dizajn',
        description:
          'Dogovaramo stranice i ključne poruke. Koristim vaš dizajn, primjere ili izrađujem vlastiti dizajn koji odobravate prije razvoja.',
      },
      {
        title: 'Izrada',
        description:
          'Izrađujem stranicu, povezujem forme i analitiku te šaljem link za pregled napretka.',
      },
      {
        title: 'Pregled i objava',
        description:
          'Prolazimo kroz komentare. Provjeravam brzinu, pristupačnost i osnove SEO-a pa objavljujem na vašoj domeni.',
      },
      {
        title: 'Podrška nakon objave',
        description:
          'Dostupan sam za ispravke i ažuriranja. Opciono održavanje počinje od 100 € mjesečno.',
      },
    ],
    faq: [
      {
        q: 'Koliko košta web stranica i koliko traje izrada?',
        a: 'Poslovne web stranice počinju od 1.250 €, dok jedna landing stranica košta manje. Broj stranica, dizajn i funkcije poput rezervacija utiču na cijenu. Kalkulator daje raspon, a kratki razgovor prethodi pisanoj ponudi. Rok zavisi od obima, sadržaja i povratnih informacija.',
      },
      {
        q: 'Radite li i dizajn?',
        a: 'Da, ili mogu koristiti vaš dizajn. Ako imate primjere, koristim ih kao polaznu tačku. U suprotnom izrađujem dizajn koji odobravate prije razvoja.',
      },
      {
        q: 'Pišete li sadržaj?',
        a: 'Najbolji rezultat je kada donesete sadržaj jer najbolje poznajete svoju firmu i kupce. Mogu ga napisati po želji i pomoći sa strukturom i ključnim porukama. Svaku stranicu odobravate prije objave.',
      },
      {
        q: 'Hoće li se stranica pojavljivati na Googleu?',
        a: 'Ugrađujem jasnu strukturu, brzinu, naslove, opise i strukturirane podatke. Pozicije zavise od konkurencije i kontinuiranog rada, pa ih ne garantujem.',
      },
      {
        q: 'Mogu li samostalno ažurirati stranicu?',
        a: 'Da, mogu dodati jednostavno uređivanje sadržaja ili sam raditi izmjene. Dogovaramo na prvom razgovoru.',
      },
      {
        q: 'Radite li s klijentima iz inostranstva?',
        a: 'Da. Radim na engleskom i prilagođavam se vašem vremenu.',
      },
    ],
    seo: {
      title: 'Izrada web stranica za firme | Zijad Lejlić',
      description:
        'Izrada profesionalnih web stranica za male firme: dizajn po mjeri, brzo učitavanje, kontakt forme i osnove SEO-a. Direktna saradnja od razgovora do objave.',
      keywords: ['izrada web stranica za firme', 'web dizajn po mjeri', 'poslovne web stranice'],
    },
  },
  'promo-videos': {
    title: 'Promo videi',
    h1: 'Izrada promo videa za firme i softverske proizvode',
    summary:
      'Izrađujem kratke videe koji pokazuju šta radi vaša firma ili proizvod, od scenarija do završne montaže za web i društvene mreže.',
    intro: [
      'Gledaoci u nekoliko sekundi odluče hoće li nastaviti gledati. Dugačak uvod ili previše teksta gubi njihovu pažnju.',
      'Planiram, animiram i montiram kratke videe koji idu direktno na stvar. Sa mnom radite od prvih bilješki do završnog fajla.',
    ],
    links: [
      { href: '/services/educational-videos', label: 'Edukativni videi' },
      { href: '/services/website-development', label: 'Web stranice za gledaoce' },
    ],
    deliverables: [
      'Scenarij i plan kadrova na odobrenje',
      'Kratak video od motion grafike i vaših snimaka, fotografija i logotipa',
      'Montaža i tekst razumljivi i bez zvuka',
      'Naracija koju snimate vi ili angažovani govornik kada je potrebna',
      'Titlovi uz govor',
      'Završni video fajl za web i društvene mreže',
    ],
    audience: [
      'Male firme koje žele predstaviti posao na mrežama',
      'Osnivači aplikacija i softvera koji trebaju brzo objasniti proizvod',
      'Firme koje najavljuju novu uslugu, stranicu ili lokaciju',
      'Timovi sa snimcima i fotografijama kojima treba montaža',
    ],
    process: [
      {
        title: 'Projektni zadatak',
        description: 'Dogovaramo publiku, kanal i cilj. Dobijate obim i pisanu ponudu.',
      },
      {
        title: 'Scenarij i kadrovi',
        description:
          'Pišem tekst i planiram scene. Odobravate prije montaže dok su izmjene jednostavne.',
      },
      {
        title: 'Animacija i montaža',
        description: 'Animiram tekst i grafiku, montiram snimke i dodajem naraciju ako postoji.',
      },
      {
        title: 'Pregled i isporuka',
        description:
          'Pregledate nacrt, šaljete komentare, a nakon dogovorenih izmjena dobijate završni fajl.',
      },
    ],
    faq: [
      {
        q: 'Koliko košta promo video i koliko traje izrada?',
        a: 'Zavisi od trajanja videa, animacije i materijala koje već imate. Nakon kratkog razgovora šaljem pisanu ponudu. Rok zavisi od obima i brzine dostave materijala i komentara.',
      },
      {
        q: 'Snimate li na lokaciji?',
        a: 'Ne. Radim s vašim snimcima, fotografijama i logotipima te dodajem motion grafiku. Ako nemate snimke, video može biti od animacije, teksta i screenshotova.',
      },
      {
        q: 'Šta trebam poslati?',
        a: 'Logo, fotografije ili snimke i kratke bilješke o ponudi. Za aplikaciju ili stranicu pomažu screenshotovi ili demo račun.',
      },
      {
        q: 'Ko snima naraciju?',
        a: 'Vi ili angažovani govornik. Mnogi kratki videi funkcionišu uz tekst na ekranu i muziku. Dogovaramo u pripremi.',
      },
      {
        q: 'Na kojem jeziku može biti video?',
        a: 'Tekst na ekranu može biti na engleskom ili bosanskom. Primjeri su na bosanskom zbog lokalne publike.',
      },
      {
        q: 'Koji format dobijam?',
        a: 'Ovdje su vertikalni videi za Reels, Shorts i priče. Format dogovaramo prema mjestu objave prije početka rada.',
      },
    ],
    seo: {
      title: 'Izrada promo videa za firme | Zijad Lejlić',
      description:
        'Izrada kratkih promotivnih videa za firme i softverske proizvode. Scenarij, motion grafika, montaža i titlovi za web stranice i društvene mreže.',
      keywords: ['izrada promo videa', 'promotivni video za firme', 'video za društvene mreže'],
    },
  },
  'educational-videos': {
    title: 'Edukativni videi',
    h1: 'Izrada edukativnih videa koji pojednostavljuju složene teme',
    summary:
      'Temu koju vaši kupci ili tim trebaju razumjeti pretvaram u jasan video, od kratkog animiranog objašnjenja do serije dužih lekcija.',
    intro: [
      'Kada ljudi nešto ne razumiju, pitaju ponovo, preskaču korak ili odustaju. Dobar video daje isto jasno objašnjenje svaki put.',
      'Pomažem vam odrediti šta gledalac zaista treba znati, a zatim to prikazujem kroz motion grafiku i jednostavan jezik.',
    ],
    links: [
      { href: '/services/promo-videos', label: 'Promo videi' },
      { href: '/services/web-app-development', label: 'Web aplikacije za lekcije i napredak' },
    ],
    deliverables: [
      'Scenarij koji dijeli temu na jednostavne korake, uz vaše odobrenje',
      'Kratko animirano objašnjenje ili lekcije od oko 5 do 10 minuta',
      'Motion grafika za ono što je teško objasniti riječima',
      'Naracija koju snimate vi ili angažovani govornik kada je potrebna',
      'Titlovi uz govor',
      'Završni fajlovi za web, kurseve ili društvene mreže',
    ],
    audience: [
      'Poliklinike i stručnjaci koji ponavljaju objašnjenja tretmana',
      'Firme koje obučavaju nove zaposlenike',
      'Autori kurseva kojima treba vizuelno dosljedna serija',
      'Timovi čiji kupci trebaju naučiti funkciju bez poziva',
    ],
    process: [
      {
        title: 'Cilj i publika',
        description:
          'Dogovaramo ko gleda, šta već zna i šta treba razumjeti. Dobijate obim i pisanu ponudu.',
      },
      {
        title: 'Scenarij i struktura',
        description:
          'Bilješke pretvaram u scenarij i scene. Vi ili vaš stručnjak provjeravate činjenice prije produkcije.',
      },
      {
        title: 'Animacija i montaža',
        description: 'Izrađujem grafiku, montiram snimke i dodajem naraciju i titlove.',
      },
      {
        title: 'Pregled i isporuka',
        description:
          'Pregledate nacrt i šaljete komentare. Nakon dogovorenih izmjena isporučujem završne fajlove.',
      },
    ],
    faq: [
      {
        q: 'Koliko košta edukativni video i koliko traje izrada?',
        a: 'Zavisi od dužine, broja videa i količine animacije. Nakon kratkog razgovora šaljem pisanu ponudu. Rok zavisi od obima i brzine odobrenja scenarija i komentara.',
      },
      {
        q: 'Ja sam stručnjak, ne pisac. Možete li pomoći sa scenarijem?',
        a: 'Da. Pošaljite bilješke, slajdove ili glasovnu poruku. Napravim scenarij, a vi provjeravate činjenice prije produkcije.',
      },
      {
        q: 'Koliko treba trajati edukativni video?',
        a: 'Što kraće tema dozvoljava. Jedno pitanje može stati u minutu ili dvije. Lekcija obično traje 5 do 10 minuta, a velika tema bolje funkcioniše kao serija.',
      },
      {
        q: 'Možete li napraviti cijelu seriju?',
        a: 'Da. Jednom dogovorimo strukturu i vizuelni stil da svi videi izgledaju i zvuče kao dio istog kursa.',
      },
      {
        q: 'Snimate li na lokaciji?',
        a: 'Ne. Radim s vašim snimcima, fotografijama, slajdovima i screenshotovima i dodajem motion grafiku.',
      },
      {
        q: 'Ko snima naraciju?',
        a: 'Vi ili angažovani govornik. U prikazanom primjeru naracija je na bosanskom, uz engleske titlove.',
      },
    ],
    seo: {
      title: 'Izrada edukativnih videa | Zijad Lejlić',
      description:
        'Izrada edukativnih videa za poliklinike, firme i autore kurseva. Scenarij, animirana objašnjenja, motion grafika i montaža kratkih i dužih lekcija.',
      keywords: [
        'izrada edukativnih videa',
        'animirani edukativni video',
        'video obuka zaposlenih',
      ],
    },
  },
  seo: {
    title: 'Tehnički SEO',
    h1: 'Tehnički SEO za web stranice koje kupci trebaju pronaći',
    summary:
      'Rješavam tehničke prepreke koje pretraživačima otežavaju pronalaženje, razumijevanje i rangiranje vaše stranice: brzinu, strukturu, strukturirane podatke i migracije.',
    intro: [
      'I dobra stranica može biti nevidljiva: sporo učitavanje na mobitelu, isti sadržaj na više adresa, nejasna struktura i neispravni linkovi nakon redizajna.',
      'Kao samostalni programer popravljam tehnički SEO direktno u kodu ili vašem programeru dajem prioritetnu listu zadataka. Na stranicama APS Aluminium i Promax Home to je uključivalo preusmjerenja, sitemap i rad na brzini.',
    ],
    links: [
      { href: '/work/aps-aluminium', label: 'APS Aluminium' },
      { href: '/work/promax-home', label: 'Promax Home' },
      { href: '/services/website-development', label: 'Izrada novih web stranica' },
    ],
    deliverables: [
      'Tehnički audit crawlanja, indeksacije, preusmjerenja, duplikata, canonical oznaka i sitemapa, s prioritetima',
      'Core Web Vitals ispravke za slike, fontove, skripte i pomjeranje layouta, uz mjerenje prije i poslije',
      'Validirani strukturirani podaci (JSON-LD) usklađeni sa sadržajem stranice',
      'Uređeni naslovi, opisi, headingi i interni linkovi ključnih stranica',
      'Mapa preusmjerenja i provjere pri redizajnu ili promjeni domene',
      'Podešavanje Search Consolea i upute za samostalnu provjeru',
    ],
    audience: [
      'Male firme čija stranica izgleda dobro, ali donosi malo upita',
      'Firme koje planiraju redizajn ili migraciju i žele sačuvati postojeće rezultate',
      'Osnivači novih stranica kojima trebaju ispravne tehničke osnove',
      'Timovi s programerom, ali bez osobe odgovorne za SEO detalje',
    ],
    process: [
      {
        title: 'Pregled stranice i ciljeva',
        description:
          'Kratko razgovaramo o ulozi stranice i ključnim podstranicama. Provjeravam kako je pretraživači trenutno vide.',
      },
      {
        title: 'Audit i prioriteti',
        description:
          'Dobijate pisanu listu problema, njihov uticaj i potreban trud. Najkorisnije izmjene idu prve.',
      },
      {
        title: 'Ispravke',
        description:
          'Mijenjam kod ili predajem precizne zadatke vašem programeru. Svaku ispravku testiram prije objave.',
      },
      {
        title: 'Mjerenje i predaja',
        description:
          'Ponovo provjeravamo brzinu i indeksaciju. Objašnjavam šta pratiti u Search Consoleu, a izvještaj ostaje vama.',
      },
    ],
    faq: [
      {
        q: 'Možete li garantovati prvo mjesto na Googleu?',
        a: 'Ne. Pozicije zavise od konkurencije, sadržaja i faktora koje niko izvan pretraživača ne kontroliše. Mogu ukloniti tehničke prepreke i pokazati stanje prije i poslije.',
      },
      {
        q: 'Šta je tehnički SEO i po čemu se razlikuje od sadržajnog?',
        a: 'Tehnički SEO omogućava pretraživačima da pronađu, učitaju i razumiju stranice: brzina, preusmjerenja, sitemap, canonical i strukturirani podaci. Sadržajni SEO se bavi onim što stranice govore. Fokusiram se na tehnički dio gdje programer najviše pomaže.',
      },
      {
        q: 'Radite li ispravke ili samo izvještaj?',
        a: 'Oboje je moguće. Ako poznajem tehnologiju vaše stranice, ispravke radim sam. Ako je održava drugi programer, dobija prioritetnu listu s preciznim koracima.',
      },
      {
        q: 'Kako poboljšavate Core Web Vitals?',
        a: 'Prvo mjerim problem, obično slike, fontove, skripte trećih strana ili pomjeranje layouta. Nakon ispravki ponovo mjerim Lighthouseom i Search Consoleom.',
      },
      {
        q: 'Radite li link building ili pisanje sadržaja?',
        a: 'Ne prodajem backlinkove niti pakete sadržaja. Popravljam tehničke temelje i kažem kojim stranicama treba bolji sadržaj.',
      },
      {
        q: 'Možete li zaštititi SEO pri redizajnu?',
        a: 'Da, najbolje prije objave. Mapiram stare adrese na nove, podešavam preusmjerenja i provjeravam naslove, strukturirane podatke i sitemap.',
      },
    ],
    seo: {
      title: 'Tehnički SEO za web stranice | Zijad Lejlić',
      description:
        'Tehnički SEO za web stranice malih firmi: audit, Core Web Vitals, strukturirani podaci, preusmjerenja i migracije. Ispravke direktno u kodu.',
      keywords: ['tehnički SEO', 'SEO audit web stranice', 'optimizacija Core Web Vitals'],
    },
  },
} satisfies Record<string, Detail>;

export function serviceDetailBs(slug: string): Detail {
  const detail = (SERVICE_DETAILS_BS as Record<string, Detail>)[slug];
  if (!detail) throw new Error(`Missing Bosnian service detail for ${slug}.`);
  return detail;
}
