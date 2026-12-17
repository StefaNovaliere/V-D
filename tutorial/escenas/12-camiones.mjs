// Parte 12: los camiones. Mis Cargas, dónde está la plata y anotar lo cobrado.
const PLATA = 'css=main :is(section,.tarjeta,.panel):has(h2:has-text("Dónde está la plata"))'
export default {
  id: '12-camiones',
  parte: 12,
  titulo: 'Camiones',
  desde: '11-sueldos',
  async correr(t) {
    await t.ir('/')
    await t.comenzar()
    const plegada = 'css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por área")) button[aria-expanded="false"]'
    if (await t.el(plegada).isVisible()) await t.tocar(plegada, 'Los camiones están en el Resumen, "Por área".')
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por área")) a[href="/area/camiones"]', 'Tocá Camiones.', { despues: 1500 })
    await t.mostrar('css=main section.panel.space-y-3', 'Fletes menos gastos del mes. Llega solo desde Mis Cargas.')
    await t.mostrar(`${PLATA} >> text=Falta anotar >> nth=0`, '"Falta anotar": lo que todavía no cobraron, o no anotaron.')
    await t.tocar(`${PLATA} >> button:text-is("Entró plata")`, 'Cuando cobran: "Entró plata".')
    await t.tocar('css=[role=dialog] [role=radio]:has-text("Transferencia o efectivo")', 'Transferencia, efectivo o cheque.')
    await t.escribir('lbl=Cuánto', '700000', 'Cuánto…', { despues: 0 })
    await t.elegir('lbl=A dónde entró', 'Galicia', '…y a dónde entró.', { despues: 0 })
    await t.tocar('css=[role=dialog] button[type=submit]', 'Anotar.', { despues: 1500 })
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por camión"))', 'Y abajo, cuánto dejó cada camión.')
  },
}
