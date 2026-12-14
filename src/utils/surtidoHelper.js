/**
 * Utilidades para cálculo de Escalas Mayoristas, Bonificaciones Configurables (Paquetes o Botellas,
 * con elección de sabor/bebida gratis) y Paquetes Surtidos por Sabores.
 */

export function obtenerGrupoSurtido(prod) {
  if (!prod || !prod.permite_surtido) return null
  return (
    (prod.marca && prod.marca.trim()) ||
    (prod.grupo_surtido && prod.grupo_surtido.trim()) ||
    'Surtido General'
  )
}

export function obtenerTipoBeneficio(prod) {
  const t = prod?.tipo_beneficio_mayor
  if (t === 'bonificacion' || t === 'ninguno' || t === 'precio_mayor') {
    return t
  }
  return 'precio_mayor'
}

export function nombreConSabor(prod) {
  if (!prod) return 'Bebida'
  const base = prod.nombre || 'Bebida'
  const sabor = prod.sabor?.trim()
  if (!sabor) return base
  if (base.toLowerCase().includes(sabor.toLowerCase())) return base
  return `${base} (${sabor})`
}

/**
 * Devuelve la lista ordenada de reglas de bonificación de un producto:
 * [{ compra_paquetes: number, regalo_cantidad: number, regalo_formato: 'paquete' | 'botella' }]
 */
export function obtenerReglasBonificacion(prod) {
  if (!prod || obtenerTipoBeneficio(prod) !== 'bonificacion') return []

  if (
    Array.isArray(prod.reglas_bonificacion) &&
    prod.reglas_bonificacion.length > 0
  ) {
    const porCompra = new Map()
    prod.reglas_bonificacion.forEach((r) => {
      const compra = Math.max(1, parseInt(r?.compra_paquetes, 10) || 0)
      const regalo = Math.max(1, parseInt(r?.regalo_cantidad, 10) || 0)
      const formato = r?.regalo_formato === 'botella' ? 'botella' : 'paquete'
      if (compra > 0 && regalo > 0) {
        porCompra.set(compra, {
          compra_paquetes: compra,
          regalo_cantidad: regalo,
          regalo_formato: formato,
        })
      }
    })
    const lista = Array.from(porCompra.values()).sort(
      (a, b) => a.compra_paquetes - b.compra_paquetes
    )
    if (lista.length > 0) return lista
  }

  const compraFallback = Math.max(1, Number(prod.bonif_compra_paquetes) || 5)
  const regaloFallback = Math.max(1, Number(prod.bonif_regalo_paquetes) || 1)
  return [
    {
      compra_paquetes: compraFallback,
      regalo_cantidad: regaloFallback,
      regalo_formato: 'paquete',
    },
  ]
}

/**
 * Formatea las reglas de bonificación para mostrarlas sin ruido visual en tarjetas y tablas.
 */
export function formatearResumenReglasBonificacion(prod, compacto = false) {
  const reglas = obtenerReglasBonificacion(prod)
  if (reglas.length === 0) return ''

  if (reglas.length === 1) {
    const r = reglas[0]
    if (r.regalo_formato === 'botella') {
      return compacto
        ? `${r.compra_paquetes} Paq → +${r.regalo_cantidad} Bot`
        : `${r.compra_paquetes} Paq + ${r.regalo_cantidad} Bot Gratis`
    }
    return compacto
      ? `${r.compra_paquetes}+${r.regalo_cantidad} Paq`
      : `${r.compra_paquetes}+${r.regalo_cantidad} Paq Gratis`
  }

  return reglas
    .map((r) =>
      r.regalo_formato === 'botella'
        ? `${r.compra_paquetes}→+${r.regalo_cantidad} Bot`
        : `${r.compra_paquetes}→+${r.regalo_cantidad} Paq`
    )
    .join(' · ')
}

/**
 * Detecta si una línea de `bono_promocion` o `bono_regalo` está expresada en Botellas sueltas (true) o en Paquetes (false).
 */
export function esBonoEnBotellas(det) {
  if (!det) return false
  if (det.formato_bono === 'botella') return true
  if (det.formato_bono === 'paquete') return false

  const nota = String(det.nota_surtido || '')
  if (nota.includes('Bot.') || /\bbotellas?\b/i.test(nota)) return true
  if (nota.includes('Paq.') || /\bpaquetes?\b/i.test(nota)) return false

  const unidPaq = Math.max(
    1,
    Number(det.unidades_por_paquete || det.productos?.unidades_por_paquete) || 6
  )
  const cant = Number(det.cantidad) || 0
  const botDesc = Number(det.unidades_totales_descontar) || 0

  if (det.tipo_venta === 'bono_regalo') {
    if (unidPaq > 1 && cant > 0 && botDesc === cant * unidPaq) return false
    return botDesc <= cant || unidPaq === 1
  }

  if (unidPaq > 1 && cant > 0 && botDesc === cant) return true
  return false
}

/**
 * Calcula la carga física total de un pedido (`venta_detalles`) sumando lo vendido + lo bonificado.
 * Ejemplo: 20 Paq vendidos + 1 Paq gratis -> `21 Paq` (`textoDetalle`: `20 + 1 gratis`).
 */
export function calcularResumenCargaFisicaDetalles(detalles = []) {
  let paquetesPagados = 0
  let paquetesGratis = 0
  let botellasPagadas = 0
  let botellasGratis = 0
  const botSurtidoPorGrupo = {}

  ;(detalles || []).forEach((det) => {
    if (!det) return
    const cant = Number(det.cantidad) || 0
    const unidPaq = Math.max(
      1,
      Number(det.unidades_por_paquete || det.productos?.unidades_por_paquete) ||
        6
    )
    const botDesc = Number(det.unidades_totales_descontar) || 0

    if (det.tipo_venta === 'paquete') {
      paquetesPagados += cant
    } else if (det.tipo_venta === 'paquete_surtido') {
      const claveGrp = `${det.grupo_surtido || det.nota_surtido || 'surtido'}__${unidPaq}`
      botSurtidoPorGrupo[claveGrp] = {
        botellas: (botSurtidoPorGrupo[claveGrp]?.botellas || 0) + (botDesc || cant),
        unidPaq,
      }
    } else if (det.tipo_venta === 'unidad') {
      botellasPagadas += cant
    } else if (
      det.tipo_venta === 'bono_promocion' ||
      det.tipo_venta === 'bono_regalo'
    ) {
      if (esBonoEnBotellas(det)) {
        botellasGratis += botDesc || cant
      } else {
        paquetesGratis += cant
      }
    }
  })

  Object.values(botSurtidoPorGrupo).forEach(({ botellas, unidPaq }) => {
    paquetesPagados += Math.floor(botellas / unidPaq)
    botellasPagadas += botellas % unidPaq
  })

  const totalPaquetesFisicos = paquetesPagados + paquetesGratis
  const totalBotellasFisicas = botellasPagadas + botellasGratis

  const partesCortas = []
  if (totalPaquetesFisicos > 0) partesCortas.push(`${totalPaquetesFisicos} Paq`)
  if (totalBotellasFisicas > 0) partesCortas.push(`${totalBotellasFisicas} Bot`)

  return {
    paquetesPagados,
    paquetesGratis,
    botellasPagadas,
    botellasGratis,
    totalPaquetesFisicos,
    totalBotellasFisicas,
    textoCorto: partesCortas.join(' + ') || '0 Paq',
  }
}

/**
 * Evalúa las reglas de bonificación sobre `paquetesComprados` aplicando primero los escalones mayores
 * (ej. con reglas 10->2 Bot y 20->1 Paq: 10 da +2 Bot, 20 da +1 Paq, 30 da +1 Paq y +2 Bot, 40 da +2 Paq, 100 da +5 Paq).
 */
export function evaluarEscalaBonificacion(paquetesComprados = 0, reglas = []) {
  const cant = Math.max(0, Number(paquetesComprados) || 0)
  if (!Array.isArray(reglas) || reglas.length === 0) {
    return { paquetesGratis: 0, botellasGratis: 0, avisoProximo: null }
  }

  const asc = [...reglas].sort((a, b) => a.compra_paquetes - b.compra_paquetes)
  const desc = [...asc].reverse()

  let restantes = cant
  let paquetesGratis = 0
  let botellasGratis = 0

  desc.forEach((regla) => {
    if (regla.compra_paquetes <= 0) return
    const veces = Math.floor(restantes / regla.compra_paquetes)
    if (veces > 0) {
      const ganado = veces * regla.regalo_cantidad
      if (regla.regalo_formato === 'botella') {
        botellasGratis += ganado
      } else {
        paquetesGratis += ganado
      }
      restantes = restantes % regla.compra_paquetes
    }
  })

  // Calcular aviso amigable hacia el próximo escalón
  let avisoProximo = null
  if (cant > 0) {
    const siguienteEscalon = asc.find((r) => r.compra_paquetes > cant)
    if (siguienteEscalon) {
      const faltan = siguienteEscalon.compra_paquetes - cant
      const etiRegalo =
        siguienteEscalon.regalo_formato === 'botella'
          ? `+${siguienteEscalon.regalo_cantidad} Bot. gratis`
          : `+${siguienteEscalon.regalo_cantidad} Paq. gratis`
      avisoProximo = `Faltan ${faltan} paq. para ${etiRegalo}`
    } else {
      const mayorRegla = desc[0]
      if (mayorRegla && restantes > 0) {
        const faltan = mayorRegla.compra_paquetes - restantes
        const etiRegalo =
          mayorRegla.regalo_formato === 'botella'
            ? `+${mayorRegla.regalo_cantidad} Bot. gratis`
            : `+${mayorRegla.regalo_cantidad} Paq. gratis`
        avisoProximo = `Faltan ${faltan} paq. más para otro ${etiRegalo}`
      }
    }
  }

  return {
    paquetesGratis,
    botellasGratis,
    avisoProximo,
  }
}

function resolverDistribucionSaboresBono({
  cantidadTotalGratis,
  eleccionSlot,
  productoDefault,
  mapaProductos,
}) {
  const total = Math.max(0, Number(cantidadTotalGratis) || 0)
  if (total <= 0 || !productoDefault) return []

  // Modo repartido entre varios sabores: { reparto: { [prodId]: cantidad } }
  if (
    eleccionSlot?.reparto &&
    typeof eleccionSlot.reparto === 'object' &&
    Object.keys(eleccionSlot.reparto).length > 0
  ) {
    const entradasValidas = Object.entries(eleccionSlot.reparto)
      .map(([pid, c]) => ({
        prod: mapaProductos[pid],
        cant: Math.max(0, parseInt(c, 10) || 0),
      }))
      .filter((x) => x.prod && x.cant > 0)

    if (entradasValidas.length > 0) {
      let acumulado = 0
      const ajustadas = []
      for (const item of entradasValidas) {
        if (acumulado >= total) break
        const tomar = Math.min(item.cant, total - acumulado)
        if (tomar > 0) {
          ajustadas.push({ prod: item.prod, cantidad: tomar })
          acumulado += tomar
        }
      }
      if (acumulado < total) {
        if (ajustadas.length > 0) {
          ajustadas[0].cantidad += total - acumulado
        } else {
          ajustadas.push({ prod: productoDefault, cantidad: total })
        }
      }
      return ajustadas
    }
  }

  // Modo directo (1 solo sabor elegido en el selector)
  const prodElegido =
    (eleccionSlot?.productoId && mapaProductos[eleccionSlot.productoId]) ||
    productoDefault

  return [{ prod: prodElegido, cantidad: total }]
}

/**
 * Calcula el resumen completo del carrito (para PreventaPage y CajaCentralPage):
 * - Suma paquetes por grupo mayorista o por grupo de bonificación de la marca.
 * - Genera filas `bono_promocion` (Bs 0) en Paquetes o Botellas permitiendo elegir el sabor/bebida gratis.
 * - Genera filas `paquete_surtido` por cada sabor elegido con ajuste exacto de centavos.
 * - Valida el stock total requerido por producto (incluyendo el sabor exacto elegido como regalo).
 */
export function calcularResumenCarritoIntegral({
  productos = [],
  cantidadesPorProducto = {},
  paquetesSurtidos = {},
  eleccionesBono = {},
  bonosManuales = [],
  stockCentralMap = null,
}) {
  const detalles = []
  let totalBs = 0
  let ahorroMayoristaBs = 0
  let totalPaquetes = 0
  let totalPaquetesGratis = 0
  let totalBotellasSueltas = 0
  let totalBotellasGratis = 0

  const mapaProductos = {}
  productos.forEach((p) => {
    if (p?.id) mapaProductos[p.id] = p
  })

  // 1. Calcular el total de paquetes acumulados por `grupo_surtido`
  const paquetesPorGrupo = {}
  productos.forEach((prod) => {
    const grupo = obtenerGrupoSurtido(prod)
    if (!grupo) return
    const cantCerrados = Number(cantidadesPorProducto[prod.id]?.paquetes) || 0
    if (cantCerrados > 0) {
      paquetesPorGrupo[grupo] = (paquetesPorGrupo[grupo] || 0) + cantCerrados
    }
  })

  Object.entries(paquetesSurtidos || {}).forEach(([grupoKey, surtidoObj]) => {
    const cantSurtidos = Number(surtidoObj?.paquetes) || 0
    if (cantSurtidos > 0) {
      paquetesPorGrupo[grupoKey] =
        (paquetesPorGrupo[grupoKey] || 0) + cantSurtidos
    }
  })

  // 1.B Agrupar paquetes comprados por Marca + Regla de Bonificación (para sumar sabores de la misma marca)
  const gruposBonificacion = {}
  const claveGrupoBonoPorProducto = {}

  const registrarEnGrupoBonificacion = (prod, paqComprados) => {
    if (!prod || obtenerTipoBeneficio(prod) !== 'bonificacion') return
    const reglas = obtenerReglasBonificacion(prod)
    if (reglas.length === 0) return

    const firmaReglas = reglas
      .map(
        (r) => `${r.compra_paquetes}:${r.regalo_cantidad}:${r.regalo_formato}`
      )
      .join('|')
    const marcaLimpia = (prod.marca || '').trim() || prod.id
    const claveGrupoBono = `${marcaLimpia}__${firmaReglas}`
    claveGrupoBonoPorProducto[prod.id] = claveGrupoBono

    if (!gruposBonificacion[claveGrupoBono]) {
      gruposBonificacion[claveGrupoBono] = {
        clave: claveGrupoBono,
        marca: (prod.marca || '').trim() || '',
        reglas,
        paquetesComprados: 0,
        primerProductoEnCarrito: null,
        primerProductoMarca: prod,
      }
    }

    if (paqComprados > 0) {
      gruposBonificacion[claveGrupoBono].paquetesComprados += paqComprados
      if (!gruposBonificacion[claveGrupoBono].primerProductoEnCarrito) {
        gruposBonificacion[claveGrupoBono].primerProductoEnCarrito = prod
      }
    }
  }

  productos.forEach((prod) => {
    const cantPaq = Number(cantidadesPorProducto[prod.id]?.paquetes) || 0
    registrarEnGrupoBonificacion(prod, cantPaq)
  })

  Object.entries(paquetesSurtidos || {}).forEach(([grupoKey, surtidoObj]) => {
    const cantPaqSurtidos = Number(surtidoObj?.paquetes) || 0
    if (cantPaqSurtidos <= 0) return
    const botellasMap = surtidoObj?.botellasPorProducto || {}
    const saboresElegidos = productos.filter(
      (p) => (Number(botellasMap[p.id]) || 0) > 0
    )
    const prodRef = saboresElegidos[0]
    if (prodRef && obtenerTipoBeneficio(prodRef) === 'bonificacion') {
      registrarEnGrupoBonificacion(prodRef, cantPaqSurtidos)
    }
  })

  // Evaluar cada grupo de bonificación una sola vez
  const resultadoPorGrupoBono = {}
  Object.values(gruposBonificacion).forEach((grp) => {
    resultadoPorGrupoBono[grp.clave] = evaluarEscalaBonificacion(
      grp.paquetesComprados,
      grp.reglas
    )
  })

  const estadoBonoPorProducto = {}
  productos.forEach((prod) => {
    const claveB = claveGrupoBonoPorProducto[prod.id]
    if (claveB && resultadoPorGrupoBono[claveB]) {
      estadoBonoPorProducto[prod.id] = {
        paquetesGrupo: gruposBonificacion[claveB].paquetesComprados,
        ...resultadoPorGrupoBono[claveB],
      }
    }
  })

  // Mapa para validar stock total de botellas requeridas por `producto_id`
  const botellasRequeridasPorProducto = {}
  const sumarBotellasRequeridas = (prodId, botellas) => {
    const cant = Number(botellas) || 0
    if (!prodId || cant <= 0) return
    botellasRequeridasPorProducto[prodId] =
      (botellasRequeridasPorProducto[prodId] || 0) + cant
  }

  // 2. Procesar paquetes cerrados y botellas sueltas individuales
  productos.forEach((prod) => {
    const cant = cantidadesPorProducto[prod.id]
    if (!cant) return

    const unidPorPaq = Number(prod.unidades_por_paquete) || 6
    const minMayor = Number(prod.min_paquetes_mayor) || 5
    const precioMenor = Number(prod.precio_paquete_menor) || 0
    const precioMayor = Number(prod.precio_paquete_mayor) || precioMenor
    const precioUnidad = Number(prod.precio_unidad) || 0
    const tipoBeneficio = obtenerTipoBeneficio(prod)
    const grupo = obtenerGrupoSurtido(prod)
    const nombreMostrar = nombreConSabor(prod)

    const paquetesParaEscala = grupo
      ? paquetesPorGrupo[grupo] || cant.paquetes
      : cant.paquetes

    // 2.1 Paquetes cerrados de un solo sabor
    if (cant.paquetes > 0) {
      const esMayorista =
        tipoBeneficio === 'precio_mayor' && paquetesParaEscala >= minMayor
      const precioAplicado = esMayorista ? precioMayor : precioMenor
      const subtotal = Number((cant.paquetes * precioAplicado).toFixed(2))

      if (esMayorista && precioMenor > precioMayor) {
        ahorroMayoristaBs += cant.paquetes * (precioMenor - precioMayor)
      }

      totalPaquetes += cant.paquetes
      totalBs += subtotal

      const botellasVendidas = cant.paquetes * unidPorPaq
      sumarBotellasRequeridas(prod.id, botellasVendidas)

      const infoBonoProd = estadoBonoPorProducto[prod.id] || null

      detalles.push({
        id_linea: `${prod.id}-paquete`,
        producto_id: prod.id,
        producto_nombre: nombreMostrar,
        producto_sabor: prod.sabor || null,
        producto_marca: prod.marca,
        unidades_por_paquete: unidPorPaq,
        tipo_venta: 'paquete',
        cantidad: cant.paquetes,
        unidades_totales_descontar: botellasVendidas,
        precio_aplicado: precioAplicado,
        subtotal,
        es_mayorista: esMayorista,
        escala_aplicada: esMayorista
          ? grupo && paquetesParaEscala > cant.paquetes
            ? `Mayorista (${grupo})`
            : 'Mayorista'
          : 'Paq. Menor',
        nota_surtido: null,
        aviso_bonificacion: infoBonoProd?.avisoProximo || null,
      })
    }

    // 2.2 Botellas sueltas
    if (cant.sueltas > 0) {
      const subtotal = Number((cant.sueltas * precioUnidad).toFixed(2))
      totalBotellasSueltas += cant.sueltas
      totalBs += subtotal
      sumarBotellasRequeridas(prod.id, cant.sueltas)

      detalles.push({
        id_linea: `${prod.id}-unidad`,
        producto_id: prod.id,
        producto_nombre: nombreMostrar,
        producto_sabor: prod.sabor || null,
        producto_marca: prod.marca,
        unidades_por_paquete: unidPorPaq,
        tipo_venta: 'unidad',
        cantidad: cant.sueltas,
        unidades_totales_descontar: cant.sueltas,
        precio_aplicado: precioUnidad,
        subtotal,
        es_mayorista: false,
        escala_aplicada: 'Bot. Suelta',
        nota_surtido: null,
      })
    }
  })

  // 3. Procesar Paquetes Surtidos por Sabores (`tipo_venta = 'paquete_surtido'`)
  Object.entries(paquetesSurtidos || {}).forEach(([grupoKey, surtidoObj]) => {
    const cantPaqSurtidos = Number(surtidoObj?.paquetes) || 0
    const botellasMap = surtidoObj?.botellasPorProducto || {}
    if (cantPaqSurtidos <= 0) return

    const saboresElegidos = productos.filter(
      (p) => (Number(botellasMap[p.id]) || 0) > 0
    )
    if (saboresElegidos.length === 0) return

    const prodRef = saboresElegidos[0]
    const unidPorPaq = Number(prodRef.unidades_por_paquete) || 6
    const minMayor = Number(prodRef.min_paquetes_mayor) || 5
    const precioMenor = Number(prodRef.precio_paquete_menor) || 0
    const precioMayor = Number(prodRef.precio_paquete_mayor) || precioMenor
    const tipoBeneficio = obtenerTipoBeneficio(prodRef)

    const totalPaquetesGrupo = paquetesPorGrupo[grupoKey] || cantPaqSurtidos
    const esMayoristaGrupo =
      tipoBeneficio === 'precio_mayor' && totalPaquetesGrupo >= minMayor
    const precioPaqueteAplicado = esMayoristaGrupo ? precioMayor : precioMenor

    if (esMayoristaGrupo && precioMenor > precioMayor) {
      ahorroMayoristaBs += cantPaqSurtidos * (precioMenor - precioMayor)
    }

    const subtotalObjetivoSurtido = Number(
      (cantPaqSurtidos * precioPaqueteAplicado).toFixed(2)
    )
    const totalBotellasDelSurtido = cantPaqSurtidos * unidPorPaq

    totalPaquetes += cantPaqSurtidos
    totalBs += subtotalObjetivoSurtido

    let sumaSubtotalesParcial = 0

    saboresElegidos.forEach((prodSabor, idx) => {
      const botellasSabor = Number(botellasMap[prodSabor.id]) || 0
      sumarBotellasRequeridas(prodSabor.id, botellasSabor)

      const precioUnitarioSurtido = Number(
        (precioPaqueteAplicado / unidPorPaq).toFixed(4)
      )

      let subtotalSabor = 0
      if (idx < saboresElegidos.length - 1) {
        subtotalSabor = Number(
          ((precioPaqueteAplicado / unidPorPaq) * botellasSabor).toFixed(2)
        )
        sumaSubtotalesParcial = Number(
          (sumaSubtotalesParcial + subtotalSabor).toFixed(2)
        )
      } else {
        subtotalSabor = Number(
          (subtotalObjetivoSurtido - sumaSubtotalesParcial).toFixed(2)
        )
      }

      detalles.push({
        id_linea: `${prodSabor.id}-surtido-${grupoKey}`,
        producto_id: prodSabor.id,
        producto_nombre: nombreConSabor(prodSabor),
        producto_sabor: prodSabor.sabor || null,
        producto_marca: prodSabor.marca,
        unidades_por_paquete: unidPorPaq,
        tipo_venta: 'paquete_surtido',
        cantidad: botellasSabor,
        unidades_totales_descontar: botellasSabor,
        precio_aplicado: precioUnitarioSurtido,
        subtotal: subtotalSabor,
        es_mayorista: esMayoristaGrupo,
        escala_aplicada: esMayoristaGrupo ? 'Surtido Mayorista' : 'Paq. Surtido',
        grupo_surtido: grupoKey,
        paquetes_surtidos_grupo: cantPaqSurtidos,
        nota_surtido: `Paq. Surtido ${grupoKey} (${botellasSabor} de ${totalBotellasDelSurtido})`,
      })
    })
  })

  // 4. Generar líneas de Bonificación Gratis (`bono_promocion`) en Paquetes y/o Botellas con Sabor Elegible
  Object.values(gruposBonificacion).forEach((grp) => {
    if (grp.paquetesComprados <= 0) return
    const resBono = resultadoPorGrupoBono[grp.clave]
    if (!resBono) return

    const prodDefault = grp.primerProductoEnCarrito || grp.primerProductoMarca
    if (!prodDefault) return

    // 4.A Bonificación en Paquetes Gratis
    if (resBono.paquetesGratis > 0) {
      const claveSlot = `${grp.clave}::paquete`
      const distribucion = resolverDistribucionSaboresBono({
        cantidadTotalGratis: resBono.paquetesGratis,
        eleccionSlot: eleccionesBono?.[claveSlot],
        productoDefault: prodDefault,
        mapaProductos,
      })

      totalPaquetesGratis += resBono.paquetesGratis

      distribucion.forEach((asig, idx) => {
        const pElegido = asig.prod
        const unidPaqElegido = Math.max(
          1,
          Number(pElegido.unidades_por_paquete) || 6
        )
        const botellasGratisLinea = asig.cantidad * unidPaqElegido
        sumarBotellasRequeridas(pElegido.id, botellasGratisLinea)

        detalles.push({
          id_linea: `bono-paq-${claveSlot}-${pElegido.id}-${idx}`,
          producto_id: pElegido.id,
          producto_nombre: nombreConSabor(pElegido),
          producto_sabor: pElegido.sabor || null,
          producto_marca: pElegido.marca,
          unidades_por_paquete: unidPaqElegido,
          tipo_venta: 'bono_promocion',
          formato_bono: 'paquete',
          clave_bono: claveSlot,
          marca_origen_bono: grp.marca,
          total_bono_slot: resBono.paquetesGratis,
          es_repartido: distribucion.length > 1,
          cantidad: asig.cantidad,
          unidades_totales_descontar: botellasGratisLinea,
          precio_aplicado: 0,
          subtotal: 0,
          es_mayorista: false,
          es_bonificacion: true,
          escala_aplicada: 'Bonificación Gratis (Paq.)',
          nota_surtido: `Bonificación Gratis (+${asig.cantidad} Paq. x${unidPaqElegido})`,
        })
      })
    }

    // 4.B Bonificación en Botellas Gratis
    if (resBono.botellasGratis > 0) {
      const claveSlot = `${grp.clave}::botella`
      const distribucion = resolverDistribucionSaboresBono({
        cantidadTotalGratis: resBono.botellasGratis,
        eleccionSlot: eleccionesBono?.[claveSlot],
        productoDefault: prodDefault,
        mapaProductos,
      })

      totalBotellasGratis += resBono.botellasGratis

      distribucion.forEach((asig, idx) => {
        const pElegido = asig.prod
        const unidPaqElegido = Math.max(
          1,
          Number(pElegido.unidades_por_paquete) || 6
        )
        sumarBotellasRequeridas(pElegido.id, asig.cantidad)

        detalles.push({
          id_linea: `bono-bot-${claveSlot}-${pElegido.id}-${idx}`,
          producto_id: pElegido.id,
          producto_nombre: nombreConSabor(pElegido),
          producto_sabor: pElegido.sabor || null,
          producto_marca: pElegido.marca,
          unidades_por_paquete: unidPaqElegido,
          tipo_venta: 'bono_promocion',
          formato_bono: 'botella',
          clave_bono: claveSlot,
          marca_origen_bono: grp.marca,
          total_bono_slot: resBono.botellasGratis,
          es_repartido: distribucion.length > 1,
          cantidad: asig.cantidad,
          unidades_totales_descontar: asig.cantidad,
          precio_aplicado: 0,
          subtotal: 0,
          es_mayorista: false,
          es_bonificacion: true,
          escala_aplicada: 'Bonificación Gratis (Bot.)',
          nota_surtido: `Bonificación Gratis (+${asig.cantidad} Bot.)`,
        })
      })
    }
  })

  // 4.C Procesar Bonificaciones Manuales agregadas directamente en "Tu Pedido" (Paquetes o Botellas a Bs 0)
  ;(bonosManuales || []).forEach((bm, idxBm) => {
    if (!bm?.producto_id) return
    const prodBono = mapaProductos[bm.producto_id]
    if (!prodBono) return

    const cant = Math.max(1, parseInt(bm.cantidad, 10) || 0)
    if (cant <= 0) return

    const esBotella = bm.formato === 'botella'
    const unidPaq = Math.max(1, Number(prodBono.unidades_por_paquete) || 6)
    const botellasDescontar = esBotella ? cant : cant * unidPaq

    if (esBotella) {
      totalBotellasGratis += cant
    } else {
      totalPaquetesGratis += cant
    }

    sumarBotellasRequeridas(prodBono.id, botellasDescontar)

    const idBono = bm.id_bono || `${prodBono.id}-${idxBm}`
    detalles.push({
      id_linea: `bono-manual-${idBono}`,
      id_bono_manual: idBono,
      es_bono_manual_carrito: true,
      producto_id: prodBono.id,
      producto_nombre: nombreConSabor(prodBono),
      producto_sabor: prodBono.sabor || null,
      producto_marca: prodBono.marca,
      unidades_por_paquete: unidPaq,
      tipo_venta: 'bono_promocion',
      formato_bono: esBotella ? 'botella' : 'paquete',
      cantidad: cant,
      unidades_totales_descontar: botellasDescontar,
      precio_aplicado: 0,
      subtotal: 0,
      es_mayorista: false,
      es_bonificacion: true,
      escala_aplicada: esBotella
        ? 'Bonificación Gratis (Bot.)'
        : 'Bonificación Gratis (Paq.)',
      nota_surtido: esBotella
        ? `Bonificación Gratis (+${cant} Bot.)`
        : `Bonificación Gratis (+${cant} Paq. x${unidPaq})`,
    })
  })

  // 5. Si se provee `stockCentralMap`, verificar alertas de stock insuficiente en Tienda Central
  const alertasSinStock = []
  if (stockCentralMap) {
    Object.entries(botellasRequeridasPorProducto).forEach(
      ([prodId, totalBotReq]) => {
        const disponible = Number(stockCentralMap[prodId]) || 0
        if (totalBotReq > disponible) {
          const prodObj = productos.find((p) => String(p.id) === String(prodId))
          alertasSinStock.push(
            `${nombreConSabor(prodObj)}: requiere ${totalBotReq} bot. y en Tienda Central hay ${disponible} bot.`
          )
        }
      }
    )
  }

  return {
    detalles,
    totalBs: Number(totalBs.toFixed(2)),
    ahorroMayoristaBs: Number(ahorroMayoristaBs.toFixed(2)),
    totalPaquetes,
    totalPaquetesGratis,
    totalBotellasSueltas,
    totalBotellasGratis,
    totalPaquetesFisicos: totalPaquetes + totalPaquetesGratis,
    totalBotellasFisicas: totalBotellasSueltas + totalBotellasGratis,
    paquetesPorGrupo,
    estadoBonoPorProducto,
    alertasSinStock,
    cantidadLineas: detalles.length,
  }
}
