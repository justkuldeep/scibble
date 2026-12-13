import type { Settings } from "@game/shared";
type Language = Settings["language"];
function translations(s: string) {
  const rows = s
    .trim()
    .split("\n")
    .map((line) => line.split("|"));
  return {
    English: rows.map((r) => r[0]),
    Hindi: rows.map((r) => r[1]),
    Spanish: rows.map((r) => r[2]),
  };
}
export const animals = translations(`
Dog|कुत्ता|Perro
Cat|बिल्ली|Gato
Horse|घोड़ा|Caballo
Donkey|गधा|Burro
Cow|गाय|Vaca
Bull|बैल|Toro
Buffalo|भैंस|Búfalo
Goat|बकरी|Cabra
Sheep|भेड़|Oveja
Pig|सूअर|Cerdo
Rabbit|खरगोश|Conejo
Mouse|चूहा|Ratón
Hamster|हैम्स्टर|Hámster
Squirrel|गिलहरी|Ardilla
Camel|ऊँट|Camello
Yak|याक|Yak
Llama|लामा|Llama
Alpaca|अल्पाका|Alpaca
Elephant|हाथी|Elefante
Lion|शेर|León
Tiger|बाघ|Tigre
Leopard|तेंदुआ|Leopardo
Cheetah|चीता|Guepardo
Jaguar|जगुआर|Jaguar
Panther|काला तेंदुआ|Pantera
Wolf|भेड़िया|Lobo
Fox|लोमड़ी|Zorro
Jackal|सियार|Chacal
Hyena|लकड़बग्घा|Hiena
Bear|भालू|Oso
Polar bear|ध्रुवीय भालू|Oso polar
Panda|पांडा|Panda
Koala|कोआला|Koala
Kangaroo|कंगारू|Canguro
Giraffe|जिराफ|Jirafa
Zebra|ज़ेब्रा|Cebra
Deer|हिरण|Ciervo
Moose|मूस|Alce
Reindeer|रेनडियर|Reno
Rhinoceros|गैंडा|Rinoceronte
Hippopotamus|दरियाई घोड़ा|Hipopótamo
Monkey|बंदर|Mono
Gorilla|गोरिल्ला|Gorila
Chimpanzee|चिंपैंजी|Chimpancé
Orangutan|ओरंगुटान|Orangután
Lemur|लीमर|Lémur
Sloth|स्लॉथ|Perezoso
Raccoon|रैकून|Mapache
Otter|ऊदबिलाव|Nutria
Beaver|बीवर|Castor
Bat|चमगादड़|Murciélago
Hedgehog|हेजहॉग|Erizo
Porcupine|साही|Puercoespín
Mongoose|नेवला|Mangosta
Mole|छछूंदर|Topo
Bison|बाइसन|Bisonte
Boar|जंगली सूअर|Jabalí
Antelope|मृग|Antílope
Gazelle|चिंकारा|Gacela
Peacock|मोर|Pavo real
Parrot|तोता|Loro
Sparrow|गौरैया|Gorrión
Crow|कौआ|Cuervo
Pigeon|कबूतर|Paloma
Owl|उल्लू|Búho
Eagle|चील|Águila
Falcon|बाज़|Halcón
Vulture|गिद्ध|Buitre
Duck|बत्तख|Pato
Goose|कलहंस|Ganso
Swan|हंस|Cisne
Rooster|मुर्गा|Gallo
Hen|मुर्गी|Gallina
Turkey|टर्की|Pavo
Penguin|पेंगुइन|Pingüino
Ostrich|शुतुरमुर्ग|Avestruz
Flamingo|फ्लेमिंगो|Flamenco
Pelican|पेलिकन|Pelícano
Crane|सारस|Grulla
Heron|बगुला|Garza
Woodpecker|कठफोड़वा|Pájaro carpintero
Kingfisher|रामचिरैया|Martín pescador
Hummingbird|गुंजन पक्षी|Colibrí
Cuckoo|कोयल|Cuco
Toucan|टूकन|Tucán
Seagull|समुद्री गल|Gaviota
Emu|एमू|Emú
Fish|मछली|Pez
Shark|शार्क|Tiburón
Whale|व्हेल|Ballena
Dolphin|डॉल्फिन|Delfín
Seal|सील|Foca
Walrus|वालरस|Morsa
Octopus|ऑक्टोपस|Pulpo
Squid|स्क्विड|Calamar
Jellyfish|जेलीफ़िश|Medusa
Starfish|तारा मछली|Estrella de mar
Seahorse|समुद्री घोड़ा|Caballito de mar
Crab|केकड़ा|Cangrejo
Lobster|लॉबस्टर|Langosta
Shrimp|झींगा|Camarón
Eel|ईल|Anguila
Goldfish|सुनहरी मछली|Pez dorado
Salmon|सैल्मन|Salmón
Tuna|टूना|Atún
Stingray|स्टिंगरे|Raya
Turtle|कछुआ|Tortuga
Crocodile|मगरमच्छ|Cocodrilo
Gharial|घड़ियाल|Gavial
Snake|साँप|Serpiente
Cobra|नाग|Cobra
Python|अजगर|Pitón
Lizard|छिपकली|Lagarto
Chameleon|गिरगिट|Camaleón
Iguana|इगुआना|Iguana
Frog|मेंढक|Rana
Toad|भेक|Sapo
Salamander|सैलामैंडर|Salamandra
Snail|घोंघा|Caracol
Slug|स्लग|Babosa
Spider|मकड़ी|Araña
Scorpion|बिच्छू|Escorpión
Ant|चींटी|Hormiga
Bee|मधुमक्खी|Abeja
Butterfly|तितली|Mariposa
Moth|पतंगा|Polilla
Mosquito|मच्छर|Mosquito
Fly|मक्खी|Mosca
Dragonfly|व्याध पतंग|Libélula
Grasshopper|टिड्डा|Saltamontes
Cricket|झींगुर|Grillo
Beetle|भृंग|Escarabajo
Ladybug|लेडीबग|Mariquita
Cockroach|तिलचट्टा|Cucaracha
Caterpillar|इल्ली|Oruga
Earthworm|केंचुआ|Lombriz
Firefly|जुगनू|Luciérnaga
Wasp|ततैया|Avispa
Termite|दीमक|Termita
Centipede|कनखजूरा|Ciempiés`);
export const items = translations(`
Pencil|पेंसिल|Lápiz
Pen|कलम|Bolígrafo
Eraser|रबड़|Goma
Ruler|पैमाना|Regla
Notebook|कॉपी|Cuaderno
Book|किताब|Libro
Paper|कागज़|Papel
Scissors|कैंची|Tijeras
Glue|गोंद|Pegamento
Marker|मार्कर|Rotulador
Chalk|चॉक|Tiza
Blackboard|श्यामपट्ट|Pizarra
Backpack|बस्ता|Mochila
Stapler|स्टेपलर|Grapadora
Envelope|लिफाफा|Sobre
Stamp|डाक टिकट|Sello
Map|नक्शा|Mapa
Globe|ग्लोब|Globo terráqueo
Compass|दिशासूचक|Brújula
Calculator|कैलकुलेटर|Calculadora
Calendar|कैलेंडर|Calendario
Clock|घड़ी|Reloj
Wristwatch|कलाई घड़ी|Reloj de pulsera
Camera|कैमरा|Cámara
Phone|फ़ोन|Teléfono
Laptop|लैपटॉप|Portátil
Keyboard|कीबोर्ड|Teclado
Headphones|हेडफ़ोन|Auriculares
Microphone|माइक्रोफ़ोन|Micrófono
Radio|रेडियो|Radio
Television|टीवी|Televisor
Remote control|रिमोट|Mando
Printer|प्रिंटर|Impresora
Battery|बैटरी|Pila
Charger|चार्जर|Cargador
Lamp|दीपक|Lámpara
Light bulb|बल्ब|Bombilla
Flashlight|टॉर्च|Linterna
Candle|मोमबत्ती|Vela
Matchbox|माचिस|Caja de cerillas
Fan|पंखा|Ventilador
Refrigerator|फ्रिज|Nevera
Oven|ओवन|Horno
Toaster|टोस्टर|Tostadora
Blender|मिक्सर|Batidora
Kettle|केतली|Hervidor
Teapot|चायदानी|Tetera
Cup|कप|Taza
Bottle|बोतल|Botella
Glass|गिलास|Vaso
Plate|थाली|Plato
Bowl|कटोरी|Cuenco
Spoon|चम्मच|Cuchara
Fork|कांटा|Tenedor
Pan|कड़ाही|Sartén
Pot|पतीला|Olla
Ladle|करछी|Cucharón
Rolling pin|बेलन|Rodillo
Jar|मर्तबान|Tarro
Basket|टोकरी|Cesta
Lunchbox|टिफिन|Fiambrera
Apron|एप्रन|Delantal
Table|मेज़|Mesa
Chair|कुर्सी|Silla
Sofa|सोफा|Sofá
Bed|बिस्तर|Cama
Pillow|तकिया|Almohada
Blanket|कंबल|Manta
Curtain|पर्दा|Cortina
Carpet|कालीन|Alfombra
Mirror|आईना|Espejo
Wardrobe|अलमारी|Armario
Shelf|शेल्फ|Estante
Door|दरवाज़ा|Puerta
Window|खिड़की|Ventana
Key|चाबी|Llave
Lock|ताला|Candado
Bell|घंटी|Campana
Vase|फूलदान|Jarrón
Bucket|बाल्टी|Cubo
Broom|झाड़ू|Escoba
Mop|पोछा|Fregona
Sponge|स्पंज|Esponja
Soap|साबुन|Jabón
Towel|तौलिया|Toalla
Toothbrush|टूथब्रश|Cepillo de dientes
Comb|कंघी|Peine
Shampoo|शैम्पू|Champú
Perfume|इत्र|Perfume
Umbrella|छाता|Paraguas
Hat|टोपी|Sombrero
Scarf|मफलर|Bufanda
Gloves|दस्ताने|Guantes
Socks|मोज़े|Calcetines
Shoes|जूते|Zapatos
Boots|बूट|Botas
Slippers|चप्पल|Zapatillas
Dress|पोशाक|Vestido
Shirt|कमीज़|Camisa
Trousers|पतलून|Pantalones
Belt|बेल्ट|Cinturón
Coat|कोट|Abrigo
Sweater|स्वेटर|Suéter
Jacket|जैकेट|Chaqueta
Sunglasses|धूप का चश्मा|Gafas de sol
Necklace|हार|Collar
Ring|अंगूठी|Anillo
Bracelet|कंगन|Pulsera
Earrings|झुमके|Pendientes
Crown|मुकुट|Corona
Wallet|बटुआ|Cartera
Suitcase|सूटकेस|Maleta
Handbag|पर्स|Bolso
Coin|सिक्का|Moneda
Ticket|टिकट|Billete
Ball|गेंद|Pelota
Balloon|गुब्बारा|Globo
Kite|पतंग|Cometa
Doll|गुड़िया|Muñeca
Dice|पासा|Dado
Puzzle|पहेली|Rompecabezas
Chessboard|शतरंज की बिसात|Tablero de ajedrez
Skateboard|स्केटबोर्ड|Monopatín
Bicycle|साइकिल|Bicicleta
Helmet|हेलमेट|Casco
Drum|ढोल|Tambor
Guitar|गिटार|Guitarra
Piano|पियानो|Piano
Flute|बाँसुरी|Flauta
Violin|वायलिन|Violín
Trumpet|तुरही|Trompeta
Ladder|सीढ़ी|Escalera
Hammer|हथौड़ा|Martillo
Paintbrush|तूलिका|Pincel
Telescope|दूरबीन|Telescopio
Magnet|चुंबक|Imán
Wheel|पहिया|Rueda
Tent|तंबू|Tienda de campaña
Anchor|लंगर|Ancla
Flag|झंडा|Bandera`);
const codes =
  "AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW".split(
    " ",
  );
function localized(locale: string) {
  const display = new Intl.DisplayNames([locale], { type: "region" });
  return codes
    .map((code) => display.of(code)!)
    .filter((name) => name.length <= 32);
}
export const countries: Record<Language, string[]> = {
  English: localized("en"),
  Hindi: localized("hi"),
  Spanish: localized("es"),
};
