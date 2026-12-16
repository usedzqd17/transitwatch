
const CONFIG = {
  refreshInterval: 60_000,

  sources: {
    train: {
      name: "Train Nomade",
      baseUrl: "https://api.trainnomade.fr/gare/",
      active: true
    },

    rer: {
      name: "Connecteur régional",
      active: false
    },

    metro: {
      name: "Connecteur métro",
      active: false
    },

    bus: {
      name: "Connecteur bus",
      active: false
    }
  }
};
