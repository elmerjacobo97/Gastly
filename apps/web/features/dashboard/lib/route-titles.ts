export const STATIC_ROUTE_TITLES = {
  "/": "Resumen",
  "/transactions": "Transacciones",
  "/events": "Eventos",
  "/recurring-payments": "Pagos recurrentes",
  "/installments": "Cuotas",
  "/loans": "Préstamos",
  "/custody": "Encargos",
  "/savings": "Metas de ahorro",
  "/wishlist": "Lista de deseos",
  "/budgets": "Presupuestos",
  "/reports": "Reportes",
  "/settings": "Configuración",
} as const satisfies Record<string, string>;
