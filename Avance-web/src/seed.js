const { hashPassword } = require("./auth");

function seedDatabase() {
  const now = new Date().toISOString();
  const futureDate = (days) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().slice(0, 10);
  };
  const users = [
    {
      id: "usr_admin",
      name: "Administrador del Sistema",
      email: "admin@rutasdelsol.pe",
      phone: "999888777",
      passwordHash: hashPassword("Admin123!"),
      role: "admin",
      active: true,
      loyaltyPoints: 0,
      lifetimePoints: 0,
      loyaltyTier: "Explorador",
      createdAt: now,
    },
    {
      id: "usr_customer",
      name: "Cliente de Demostración",
      email: "cliente@rutasdelsol.pe",
      phone: "987654321",
      passwordHash: hashPassword("Cliente123!"),
      role: "customer",
      active: true,
      loyaltyPoints: 1850,
      lifetimePoints: 1850,
      loyaltyTier: "Viajero",
      createdAt: now,
    },
  ];

  const destinations = [
    {
      id: "dst_cusco",
      slug: "cusco-magico",
      name: "Cusco & Machu Picchu",
      region: "Sur",
      category: "Cultura",
      image: "/assets/images/cusco.jpg",
      summary: "Explora la capital inca, el Valle Sagrado y Machu Picchu.",
      description: "Un viaje de seis días entre historia viva, paisajes andinos, gastronomía local y uno de los sitios arqueológicos más admirados del mundo.",
      price: 899,
      discountPercent: 12,
      durationDays: 6,
      durationNights: 5,
      rating: 4.9,
      capacity: 18,
      featured: true,
      active: true,
      highlights: ["Machu Picchu", "Sacred Valley", "Cusco city tour", "Guía local"],
      itinerary: [
        "Llegada a Cusco y aclimatación",
        "Centro histórico y sitios arqueológicos cercanos",
        "Experiencia de día completo en el Valle Sagrado",
        "Visita guiada a Machu Picchu",
        "Día cultural libre",
        "Retorno a Lima"
      ],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_arequipa",
      slug: "arequipa-colca",
      name: "Arequipa & Cañón del Colca",
      region: "Sur",
      category: "Aventura",
      image: "/assets/images/arequipa.jpg",
      summary: "Arquitectura de la Ciudad Blanca y un espectacular cañón andino.",
      description: "Descubre calles coloniales, gastronomía regional, miradores naturales y el majestuoso vuelo del cóndor andino.",
      price: 699,
      discountPercent: 8,
      durationDays: 5,
      durationNights: 4,
      rating: 4.8,
      capacity: 20,
      featured: true,
      active: true,
      highlights: ["Santa Catalina", "Cañón del Colca", "Mirador del Cóndor", "Gastronomía local"],
      itinerary: ["Llegada y caminata por la ciudad", "City tour de Arequipa", "Viaje al Colca", "Mirador del Cóndor", "Retorno"],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_huacachina",
      slug: "huacachina-adventure",
      name: "Huacachina Adventure",
      region: "Costa",
      category: "Aventura",
      image: "/assets/images/huacachina2.jpg",
      summary: "Dunas del desierto, buggies, sandboarding y atardecer.",
      description: "Una escapada de dos días que combina adrenalina, paisajes desérticos y una experiencia relajante en el oasis.",
      price: 249,
      discountPercent: 15,
      durationDays: 2,
      durationNights: 1,
      rating: 4.7,
      capacity: 24,
      featured: true,
      active: true,
      highlights: ["Paseo en buggy", "Sandboarding", "Atardecer en el oasis", "Degustación de pisco"],
      itinerary: ["Lima a Ica y visita a viñedo", "Dunas, sandboarding y retorno"],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_tarappoto",
      slug: "tarapoto-nature",
      name: "Tarapoto Nature",
      region: "Selva",
      category: "Naturaleza",
      image: "/assets/images/tarapoto.jpg",
      summary: "Cataratas, lagunas, sabores tropicales y calidez amazónica.",
      description: "Un viaje refrescante a la selva alta con actividades guiadas en la naturaleza y experiencias locales cuidadosamente seleccionadas.",
      price: 599,
      discountPercent: 10,
      durationDays: 4,
      durationNights: 3,
      rating: 4.8,
      capacity: 16,
      featured: true,
      active: true,
      highlights: ["Catarata de Ahuashiyacu", "Laguna Azul", "Gastronomía local", "Traslados al aeropuerto"],
      itinerary: ["Llegada y city tour", "Ahuashiyacu", "Laguna Azul", "Retorno"],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_puno",
      slug: "puno-titicaca",
      name: "Puno & Lake Titicaca",
      region: "Sur",
      category: "Cultura",
      image: "/assets/images/puno.jpg",
      summary: "Tradiciones vivas en el lago navegable más alto del mundo.",
      description: "Conoce comunidades locales, navega por el lago Titicaca y descubre la riqueza cultural del altiplano peruano.",
      price: 529,
      discountPercent: 5,
      durationDays: 4,
      durationNights: 3,
      rating: 4.7,
      capacity: 18,
      featured: false,
      active: true,
      highlights: ["Islas de los Uros", "Taquile", "Sillustani", "Guía cultural"],
      itinerary: ["Llegada a Puno", "Uros y Taquile", "Sillustani", "Retorno"],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_iquitos",
      slug: "iquitos-amazon",
      name: "Iquitos Amazon Experience",
      region: "Selva",
      category: "Naturaleza",
      image: "/assets/images/iquitos.jpg",
      summary: "Navegación por el río Amazonas, fauna y alojamiento en la selva.",
      description: "Un itinerario inmersivo en la selva para viajeros que buscan naturaleza, observación y auténtica hospitalidad amazónica.",
      price: 849,
      discountPercent: 7,
      durationDays: 5,
      durationNights: 4,
      rating: 4.9,
      capacity: 14,
      featured: false,
      active: true,
      highlights: ["Río Amazonas", "Lodge en la selva", "Caminata de observación", "Comunidad local"],
      itinerary: ["Llegada y traslado fluvial", "Caminata por la selva", "Visita a comunidad", "Observación de fauna", "Retorno"],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_huaraz",
      slug: "huaraz-cordillera",
      name: "Huaraz & Cordillera Blanca",
      region: "Sierra",
      category: "Aventura",
      image: "/assets/images/huaraz.jpg",
      summary: "Lagunas turquesa, nevados y trekking de altura.",
      description: "Una experiencia de montaña con aclimatación progresiva y visitas guiadas a atractivos naturales icónicos.",
      price: 649,
      discountPercent: 6,
      durationDays: 5,
      durationNights: 4,
      rating: 4.8,
      capacity: 15,
      featured: false,
      active: true,
      highlights: ["Laguna 69", "Llanganuco", "Pastoruri", "Guía de montaña"],
      itinerary: ["Llegada y aclimatación", "Llanganuco", "Laguna 69", "Pastoruri", "Retorno"],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_mancora",
      slug: "mancora-beach",
      name: "Mancora Beach Escape",
      region: "Norte",
      category: "Relax",
      image: "/assets/images/mancora.jpg",
      summary: "Playas cálidas, vida marina, atardeceres y gastronomía costera.",
      description: "Una escapada relajante al norte con actividades opcionales para parejas, familias y grupos de amigos.",
      price: 479,
      discountPercent: 10,
      durationDays: 4,
      durationNights: 3,
      rating: 4.6,
      capacity: 22,
      featured: false,
      active: true,
      highlights: ["Hotel frente al mar", "Tour de tortugas", "Atardecer", "Desayuno"],
      itinerary: ["Llegada y tiempo de playa", "Excursión marina", "Día libre", "Retorno"],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_chachapoyas",
      slug: "chachapoyas-kuelap",
      name: "Chachapoyas & Kuelap",
      region: "Norte",
      category: "Cultura",
      image: "/assets/images/chachapoyas.jpg",
      summary: "Bosque de nubes, fortaleza de Kuélap y catarata de Gocta.",
      description: "Una ruta equilibrada entre arqueología, paisajes y tradiciones locales en una de las regiones más fascinantes del Perú.",
      price: 779,
      discountPercent: 9,
      durationDays: 5,
      durationNights: 4,
      rating: 4.9,
      capacity: 16,
      featured: false,
      active: true,
      highlights: ["Kuelap", "Gocta", "Bosque de nubes", "Guía local"],
      itinerary: ["Llegada", "Kuelap", "Gocta", "Pueblos locales", "Retorno"],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_nazca",
      slug: "nazca-lines",
      name: "Líneas de Nazca Discovery",
      region: "Costa",
      category: "Cultura",
      image: "/assets/images/nazca.jpg",
      summary: "Geoglifos milenarios, arqueología del desierto y paisajes costeros.",
      description: "Una ruta que revela el misterio de la cultura Nazca mediante visitas guiadas y un sobrevuelo opcional.",
      price: 389,
      discountPercent: 0,
      durationDays: 3,
      durationNights: 2,
      rating: 4.6,
      capacity: 18,
      featured: false,
      active: true,
      highlights: ["Líneas de Nazca", "Chauchilla", "Museo", "Traslados"],
      itinerary: ["Lima a Nazca", "Experiencia Nazca", "Retorno"],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_trujillo",
      slug: "trujillo-moche",
      name: "Trujillo & Moche Route",
      region: "Norte",
      category: "Cultura",
      image: "/assets/images/trujillo.jpg",
      summary: "Chan Chan, huacas, arquitectura colonial y gastronomía norteña.",
      description: "Una ruta cultural que combina patrimonio precolombino, calles históricas y gastronomía memorable.",
      price: 459,
      discountPercent: 4,
      durationDays: 4,
      durationNights: 3,
      rating: 4.7,
      capacity: 20,
      featured: false,
      active: true,
      highlights: ["Chan Chan", "Huaca de la Luna", "Huanchaco", "City tour"],
      itinerary: ["Llegada", "Ruta Moche", "Chan Chan y Huanchaco", "Retorno"],
      createdAt: now,
      updatedAt: now
    },
    {
      id: "dst_oxapampa",
      slug: "oxapampa-green-route",
      name: "Oxapampa Green Route",
      region: "Selva",
      category: "Naturaleza",
      image: "/assets/images/oxapampa.jpg",
      summary: "Valles verdes, cataratas, café y diversidad cultural.",
      description: "Un itinerario tranquilo por la selva central, ideal para quienes buscan naturaleza y productos regionales.",
      price: 549,
      discountPercent: 11,
      durationDays: 4,
      durationNights: 3,
      rating: 4.8,
      capacity: 18,
      featured: false,
      active: true,
      highlights: ["Cataratas", "Ruta del café", "Villa Rica", "Productos locales"],
      itinerary: ["Llegada", "Circuito de cataratas", "Villa Rica", "Retorno"],
      createdAt: now,
      updatedAt: now
    }
  ];

  const airDestinationIds = new Set(["dst_cusco", "dst_tarappoto", "dst_iquitos", "dst_mancora"]);
  destinations.forEach((destination) => {
    const isAir = airDestinationIds.has(destination.id);
    destination.transportMode = isAir ? "Vuelo + traslados" : "Bus turístico";
    destination.operator = isAir ? "Rutas del Sol Air Partner" : "Rutas del Sol Express";
    destination.boardingPoint = isAir ? "Aeropuerto Internacional Jorge Chávez, Lima" : "Terminal Rutas del Sol, Javier Prado, Lima";
    destination.departureSlots = isAir ? ["06:15", "13:40", "19:20"] : ["06:30", "21:00"];
    destination.baggage = isAir ? "Equipaje de mano + 1 maleta de 20 kg" : "1 mochila + 1 equipaje de 20 kg";
  });

  const reservations = [
    {
      id: "res_demo_1",
      code: "RDS-2026-DEMO01",
      userId: "usr_customer",
      destinationId: "dst_cusco",
      travelDate: futureDate(21),
      people: 2,
      unitPrice: 899,
      discountPercent: 12,
      campaignDiscountPercent: 0,
      fixedDiscount: 0,
      baseTotal: 1798,
      total: 1582.24,
      departureTime: "06:15",
      transportMode: "Vuelo + traslados",
      boardingPoint: "Aeropuerto Internacional Jorge Chávez, Lima",
      promoCode: "",
      pointsEstimated: 158,
      pointsAwarded: true,
      status: "confirmed",
      notes: "Se solicitan asientos junto a la ventana.",
      createdAt: now,
      updatedAt: now
    },
    {
      id: "res_demo_2",
      code: "RDS-2026-DEMO02",
      userId: "usr_customer",
      destinationId: "dst_huacachina",
      travelDate: futureDate(45),
      people: 3,
      unitPrice: 249,
      discountPercent: 15,
      campaignDiscountPercent: 0,
      fixedDiscount: 0,
      baseTotal: 747,
      total: 634.95,
      departureTime: "06:30",
      transportMode: "Bus turístico",
      boardingPoint: "Terminal Rutas del Sol, Javier Prado, Lima",
      promoCode: "",
      pointsEstimated: 63,
      pointsAwarded: false,
      status: "payment_review",
      notes: "",
      createdAt: now,
      updatedAt: now
    }
  ];

  const payments = [
    {
      id: "pay_demo_1",
      reservationId: "res_demo_1",
      userId: "usr_customer",
      method: "card",
      amount: 1582.24,
      reference: "CARD-4242",
      proofName: "",
      proofData: "",
      status: "approved",
      createdAt: now,
      reviewedAt: now
    },
    {
      id: "pay_demo_2",
      reservationId: "res_demo_2",
      userId: "usr_customer",
      method: "yape",
      amount: 634.95,
      reference: "YAPE-DEMO-9381",
      proofName: "",
      proofData: "",
      status: "pending",
      createdAt: now,
      reviewedAt: null
    }
  ];

  const campaigns = [
    {
      id: "cmp_fiestas_patris",
      code: "VIVAELPERU",
      title: "Fiestas Patrias: viaja por el Perú",
      description: "Obtén 10% adicional en rutas culturales seleccionadas y duplica tus Puntos Sol.",
      discountPercent: 10,
      pointsMultiplier: 2,
      minSpend: 400,
      destinationIds: ["dst_cusco", "dst_puno", "dst_trujillo", "dst_chachapoyas"],
      badge: "Edición nacional",
      startsAt: futureDate(-15),
      endsAt: futureDate(75),
      active: true,
      createdAt: now
    },
    {
      id: "cmp_selva",
      code: "SELVA15",
      title: "Escápate a la selva",
      description: "15% adicional para Tarapoto, Iquitos y Oxapampa en salidas seleccionadas.",
      discountPercent: 15,
      pointsMultiplier: 1.5,
      minSpend: 500,
      destinationIds: ["dst_tarappoto", "dst_iquitos", "dst_oxapampa"],
      badge: "Naturaleza",
      startsAt: futureDate(-5),
      endsAt: futureDate(60),
      active: true,
      createdAt: now
    },
    {
      id: "cmp_weekend",
      code: "FINDE10",
      title: "Fin de semana con aventura",
      description: "10% adicional en Huacachina y Nazca para una escapada rápida desde Lima.",
      discountPercent: 10,
      pointsMultiplier: 1,
      minSpend: 200,
      destinationIds: ["dst_huacachina", "dst_nazca"],
      badge: "Escapada",
      startsAt: futureDate(-10),
      endsAt: futureDate(40),
      active: true,
      createdAt: now
    }
  ];

  const checkIns = [];
  const loyaltyTransactions = [
    {
      id: "lty_welcome_customer",
      userId: "usr_customer",
      type: "earn",
      points: 250,
      description: "Bono de bienvenida Club Sol",
      referenceId: "usr_customer",
      createdAt: now
    },
    {
      id: "lty_demo_trip",
      userId: "usr_customer",
      type: "earn",
      points: 1600,
      description: "Puntos acumulados por viajes anteriores",
      referenceId: "res_demo_1",
      createdAt: now
    }
  ];
  const rewards = [];

  const messages = [
    {
      id: "msg_demo_1",
      userId: null,
      name: "Marina Torres",
      email: "marina@example.com",
      phone: "987111222",
      subject: "Información sobre paquete familiar",
      message: "Solicito información sobre salidas familiares durante octubre.",
      status: "new",
      createdAt: now,
      updatedAt: now
    }
  ];

  return {
    meta: {
      version: 2,
      createdAt: now,
      updatedAt: now
    },
    users,
    destinations,
    reservations,
    payments,
    campaigns,
    checkIns,
    loyaltyTransactions,
    rewards,
    messages,
    audit: []
  };
}

module.exports = { seedDatabase };
