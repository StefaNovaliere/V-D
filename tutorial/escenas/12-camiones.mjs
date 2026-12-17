// Parte 12: los camiones. Mis Cargas, actualizar, dónde está la plata,
// anotar, corregir, meses anteriores y por camión.
const DLG = 'css=[role=dialog]'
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
    if (await t.el(plegada).isVisible()) await t.tocar(plegada, 'Los camiones se ven desde el Resumen, en "Por área".')
    else await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por área"))', 'Los camiones se ven desde el Resumen, en "Por área".')
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por área")) a[href="/area/camiones"]', 'Tocá Camiones.', { despues: 2200 })
    await t.mostrar('css=main section.panel.space-y-3', 'Lo que dejaron los camiones en el mes: fletes menos gastos. Llega solo desde Mis Cargas.')
    await t.tocar('css=main button:text-is("Actualizar")', 'Se actualiza sola al abrir la app. Para traer lo último ya: "Actualizar".', { despues: 2400 })
    await t.mostrar(PLATA, '"Dónde está la plata": lo que dejaron los camiones ya suma en el balance. Acá anotan cómo se los pagaron.')
    await t.mostrar(`${PLATA} >> text=Falta anotar >> nth=0`, '"Falta anotar": lo que todavía no les pagaron, o no anotaron.')
    // Entró plata
    await t.tocar(`${PLATA} >> button:text-is("Entró plata")`, 'Cuando cobran un flete: "Entró plata".')
    await t.mostrar('css=[role=dialog] [role=radiogroup][aria-label="Cómo"]', 'Por transferencia o efectivo, o con un cheque.')
    await t.tocar('css=[role=dialog] [role=radio]:has-text("Transferencia o efectivo")', 'Esta vez, una transferencia.')
    await t.escribir('lbl=Cuánto', '700000', 'Cuánto entró.')
    await t.elegir('lbl=Es plata de los viajes de', 'Diciembre', 'De los viajes de qué mes es.')
    await t.elegir('lbl=A dónde entró', 'Galicia', 'A dónde entró.')
    await t.mostrar('css=[role=dialog] input[type=date]', 'La fecha.')
    await t.escribir('css=[role=dialog] label:has-text("Nota") input', 'Transferencia de un cliente', 'Una nota, si quieren.')
    await t.tocar('css=[role=dialog] button[type=submit]', '"Anotar".', { despues: 2200 })
    await t.mostrar(PLATA, 'Baja lo que falta anotar. Queda en la lista de abajo.')
    // Con cheque
    await t.tocar(`${PLATA} >> button:text-is("Entró plata")`, 'Si les pagaron con un cheque…')
    await t.tocar('css=[role=dialog] [role=radio]:has-text("Nos dieron un cheque")', '…"Nos dieron un cheque".')
    await t.mostrar(DLG, 'Se agregan los datos del cheque. Después se sigue en Cheques, como cualquier otro.')
    await t.tocar('css=[role=dialog] button.rounded-lg[aria-label="Cerrar"]', 'Esta vez no.')
    // Salió plata
    await t.tocar(`${PLATA} >> button:text-is("Salió plata")`, 'Si pagaron algo de los camiones: "Salió plata".')
    await t.mostrar('css=[role=dialog] [role=radiogroup][aria-label="Cómo"]', 'De una cuenta o efectivo, o con un cheque nuestro.')
    await t.tocar('css=[role=dialog] button.rounded-lg[aria-label="Cerrar"]', 'Cerramos.')
    // Corregir y borrar
    await t.tocar(`${PLATA} >> [aria-label^="Corregir: entró a Galicia"] >> nth=0`, 'Para corregir algo anotado, se toca.')
    await t.escribir('lbl=Cuánto', '750000', 'Cambiá lo que haga falta.')
    await t.tocar('css=[role=dialog] button[type=submit]', '"Guardar cambios".', { despues: 2000 })
    await t.tocar(`${PLATA} >> [aria-label="Borrar lo anotado"] >> nth=0`, 'Para borrarlo, el tachito.')
    await t.mostrar(DLG, 'Pide confirmar.')
    await t.tocar('css=[role=dialog] button:text-is("No")', 'Lo dejamos.')
    await t.tocar(`${PLATA} >> button:has-text("Falta anotar en")`, 'Si quedó algo de meses anteriores, aparece este aviso. Tocándolo se va a ese mes.', { despues: 2000 })
    await t.mostrar(PLATA, 'Acá se anota lo que pagaron de ese mes.')
    await t.tocar('css=[aria-label="Mes siguiente"]', 'Volvemos a diciembre.', { despues: 1800 })
    await t.mostrar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por camión"))', 'Cuánto dejó cada camión en el mes.')
    await t.tocar('css=main :is(section,.tarjeta,.panel):has(h2:has-text("Por camión")) a >> nth=0', 'Tocando uno se ven sus movimientos.', { despues: 2200 })
    await t.mostrar('css=main', 'Fletes y gastos de ese camión. Lo que viene de Mis Cargas no se edita acá: se corrige en Mis Cargas.', { ms: 3600 })
  },
}
