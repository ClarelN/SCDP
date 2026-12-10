// Mesures de la campagne EIES de Kribi (9–11 juin 2026) – site SCDP.
// Plages [min, max] ; unités : µg/m³ (particules), dB(A) (bruit), %LEL (explosivité).
window.EIES_SITES = window.EIES_SITES || {};
window.EIES_SITES.scdp = {
  key: "scdp",
  name: "Terminal à hydrocarbures SCDP",
  shortName: "SCDP",
  reference: "MP-EIES-KRIBI-SCDP-RF-001",
  context: "emprise d’environ 250 ha",
  stations: [
    {
      id: "S1",
      name: "Forêt vierge (témoin)",
      lat: 2.69,
      lon: 9.883056,
      status: "warn",
      note: "Ambiance forestière naturelle. Méthane biogénique détecté (décomposition organique).",
      particles: [
        {
          period: "09 juin",
          pm25: [4.8, 5.1],
          pm10: [7.2, 9.1]
        },
        {
          period: "10 juin",
          pm25: [4.5, 5.1],
          pm10: [7.8, 9.1]
        },
        {
          period: "11 juin",
          pm25: [4.8, 5.5],
          pm10: [7.2, 8.9]
        }
      ],
      lel: [4, 6],
      gases: [
        "H₂S/NO₂/CO/SO₂ = 0 ppm",
        "LEL = 4–6 %LEL (seuil alarme : 10%)"
      ],
      noise: [
        {
          period: "09 juin",
          lmax: [56.5, 60],
          leqDay: [52, 56.7]
        },
        {
          period: "10 juin",
          lmax: [58, 59.1],
          leqDay: [52.4, 54.8]
        },
        {
          period: "11 juin",
          lmax: [59.1, 60.1],
          leqDay: [54, 56.9]
        }
      ],
      weather: [
        "T° : 31,8–33,8°C | HR : 58–65% | Vent : 5,5–5,8 km/h SW | P : ~1012–1014 hPa"
      ],
      action: "LEL biogénique stable sur 3 jours. Surveillance obligatoire avant défrichage."
    },
    {
      id: "S2",
      name: "Zone portuaire (alt. 80 m)",
      lat: 2.693611,
      lon: 9.895,
      status: "ok",
      note: "Altitude 80 m. Ambiance calme, humidité élevée. Aucune source polluante active.",
      particles: [
        {
          period: "09 juin",
          pm25: [4.5, 4.9],
          pm10: [7.8, 8.9]
        },
        {
          period: "10 juin",
          pm25: [4.6, 5.1],
          pm10: [8.3, 8.7]
        },
        {
          period: "11 juin",
          pm25: [4.9, 5.3],
          pm10: [8.8, 9.1]
        }
      ],
      lel: [0, 0],
      gases: [
        "H₂S/NO₂/CO/SO₂ = 0 ppm",
        "LEL = 0 %LEL"
      ],
      noise: [
        {
          period: "09 juin",
          lmax: [48.3, 66.7],
          leqDay: [41.6, 44.8]
        },
        {
          period: "10 juin",
          lmax: [48.5, 64],
          leqDay: [41.2, 44.6]
        },
        {
          period: "11 juin",
          lmax: [47.4, 65.8],
          leqDay: [42.4, 43.6]
        }
      ],
      weather: [
        "T° : 32,5–33,5°C | HR : 80–92% | Vent : 6,8–7,1 km/h SW | P : ~1011–1013 hPa"
      ],
      action: null
    },
    {
      id: "S3",
      name: "Zone portuaire (défrichage)",
      lat: 2.693611,
      lon: 9.894167,
      status: "warn",
      note: "Activités de défrichage en amont. Pics sonores liés aux engins.",
      particles: [
        {
          period: "09 juin",
          pm25: [5.3, 6.8],
          pm10: [9.8, 12.2]
        },
        {
          period: "10 juin",
          pm25: [5.1, 6.7],
          pm10: [9.1, 11.9]
        },
        {
          period: "11 juin",
          pm25: [4.9, 6.9],
          pm10: [9, 12.8]
        }
      ],
      lel: [0, 0],
      gases: [
        "H₂S/NO₂/CO/SO₂ = 0 ppm",
        "LEL = 0 %LEL"
      ],
      noise: [
        {
          period: "09 juin",
          lmax: [55.3, 72.1],
          leqDay: [55.5, 57.2]
        },
        {
          period: "10 juin",
          lmax: [58.2, 69.9],
          leqDay: [53.6, 58.9]
        },
        {
          period: "11 juin",
          lmax: [58.4, 73],
          leqDay: [52.2, 61.1]
        }
      ],
      weather: [
        "T° : 28,8–30,5°C | HR : 82–92% | Vent : 6,7–6,9 km/h SW | P : ~1011–1012 hPa"
      ],
      action: "Leq jour légèrement dépassé lié aux engins de défrichage. Suivi renforcé requis."
    },
    {
      id: "S4",
      name: "Entrée portuaire",
      lat: 2.718056,
      lon: 9.865278,
      status: "alert",
      note: "Piste latéritique non bitumée. Trafic intense de véhicules lourds. Source principale : poussières routières.",
      particles: [
        {
          period: "09 juin",
          pm25: [86.2, 121.8],
          pm10: [156.4, 231.8]
        },
        {
          period: "10 juin",
          pm25: [86.4, 114.4],
          pm10: [148.2, 248]
        },
        {
          period: "11 juin",
          pm25: [85.5, 114.8],
          pm10: [155.5, 255.4]
        }
      ],
      lel: [0, 0],
      gases: [
        "H₂S/NO₂/CO/SO₂ = 0 ppm",
        "LEL = 0 %LEL",
        "PPV max : 0,33 mm/s (conforme DIN 4150-3)"
      ],
      noise: [
        {
          period: "09 juin",
          lmax: [81.5, 84.7],
          leqDay: [75.6, 77.7]
        },
        {
          period: "10 juin",
          lmax: [82.1, 86.6],
          leqDay: [74.8, 79.2]
        },
        {
          period: "11 juin",
          lmax: [85.7, 88.7],
          leqDay: [77.5, 81.9]
        }
      ],
      weather: [
        "T° : 30–32°C | HR : 60–68% | Vent : 6,0–6,5 km/h SW | P : ~1011–1013 hPa"
      ],
      action: "Bitumage prioritaire de la piste d'accès. Arrosage régulier. EPI FFP2 et protections auditives obligatoires. Vitesse limitée à 20 km/h."
    }
  ]
};
