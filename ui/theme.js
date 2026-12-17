// before first paint, so a chosen theme never flashes the other one
document.documentElement.dataset.theme = localStorage.getItem("kin-theme") || "system";
