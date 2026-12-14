import React, { useState, useMemo } from 'react'
import {
  Minus,
  Plus,
  X,
  Gift,
  SlidersHorizontal,
  Check,
  Search,
} from 'lucide-react'
import { esBonoEnBotellas, nombreConSabor } from '../utils/surtidoHelper'

function formatearBsCorto(n) {
  const val = Number(n) || 0
  return `Bs ${val.toLocaleString('es-BO', {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatearResumenUnidadesPedido({
  totalPaquetes = 0,
  totalPaquetesGratis = 0,
  totalBotellasSueltas = 0,
  totalBotellasGratis = 0,
}) {
  const paqFisicos =
    (Number(totalPaquetes) || 0) + (Number(totalPaquetesGratis) || 0)
  const botFisicas =
    (Number(totalBotellasSueltas) || 0) + (Number(totalBotellasGratis) || 0)
  const partes = []

  if (paqFisicos > 0) {
    if (totalPaquetesGratis > 0 && totalPaquetes > 0) {
      partes.push(
        `${paqFisicos} Paq (${totalPaquetes}+${totalPaquetesGratis} gratis)`
      )
    } else if (totalPaquetesGratis > 0) {
      partes.push(`${totalPaquetesGratis} Paq gratis`)
    } else {
      partes.push(`${totalPaquetes} Paq`)
    }
  }

  if (botFisicas > 0) {
    if (totalBotellasGratis > 0 && totalBotellasSueltas > 0) {
      partes.push(`${botFisicas} Bot (${totalBotellasGratis} gratis)`)
    } else if (totalBotellasGratis > 0) {
      partes.push(`+${totalBotellasGratis} Bot gratis`)
    } else {
      partes.push(`${totalBotellasSueltas} Bot`)
    }
  }

  return partes.join(' + ') || '0 items'
}

/**
 * Tabla ultra limpia y sin ruido visual para el resumen del pedido (Preventa y Caja Central).
 * Incluye:
 * - Selector directo de sabor para bonificaciones automáticas (y reparto entre sabores).
 * - Botón directo "+ Agregar bonificación / regalo (Bs 0)" para elegir sabor y entregar por Paquete o por Botella (Unidad).
 */
export default function OrderSummaryTable({
  detalles = [],
  productosDisponibles = [],
  eleccionesBono = {},
  onCambiarSaborBono,
  onAgregarBonoManual,
  onActualizarBonoManual,
  onQuitarBonoManual,
  onCambiarCantidad,
  onQuitarLinea,
  onEditarSurtido,
  maxHeightClass = 'max-h-80',
}) {
  // Modal ligero para repartir bonificación automática cuando ganó >1 unidad
  const [slotRepartoAbierto, setSlotRepartoAbierto] = useState(null)
  const [borradorReparto, setBorradorReparto] = useState({})

  // Modal ligero para "+ Agregar Bonificación / Regalo (Bs 0)" directamente en Tu Pedido
  const [modalBonoManualAbierto, setModalBonoManualAbierto] = useState(false)
  const [busquedaBonoManual, setBusquedaBonoManual] = useState('')
  const [bonoManualProdId, setBonoManualProdId] = useState('')
  const [bonoManualFormato, setBonoManualFormato] = useState('paquete') // 'paquete' | 'botella'
  const [bonoManualCantidad, setBonoManualCantidad] = useState(1)

  const productosActivos = useMemo(
    () => (productosDisponibles || []).filter((p) => p && p.activo !== false),
    [productosDisponibles]
  )

  // Marcas presentes actualmente en el carrito para priorizar sus sabores arriba
  const marcasEnCarritoSet = useMemo(() => {
    const s = new Set()
    detalles.forEach((d) => {
      if (d?.producto_marca && d.tipo_venta !== 'bono_promocion') {
        s.add(String(d.producto_marca).trim().toLowerCase())
      }
    })
    return s
  }, [detalles])

  const productosOrdenadosParaBono = useMemo(() => {
    const enCarrito = []
    const resto = []
    productosActivos.forEach((p) => {
      const m = (p.marca || '').trim().toLowerCase()
      if (m && marcasEnCarritoSet.has(m)) {
        enCarrito.push(p)
      } else {
        resto.push(p)
      }
    })
    return [...enCarrito, ...resto]
  }, [productosActivos, marcasEnCarritoSet])

  const productosFiltradosModalManual = useMemo(() => {
    const q = busquedaBonoManual.trim().toLowerCase()
    if (!q) return productosOrdenadosParaBono
    return productosOrdenadosParaBono.filter(
      (p) =>
        p.nombre?.toLowerCase().includes(q) ||
        p.sabor?.toLowerCase().includes(q) ||
        p.marca?.toLowerCase().includes(q)
    )
  }, [productosOrdenadosParaBono, busquedaBonoManual])

  const abrirModalNuevoBonoManual = () => {
    const primerProdEnPedido = detalles.find(
      (d) => d.tipo_venta !== 'bono_promocion' && d.producto_id
    )
    const idInicial =
      primerProdEnPedido?.producto_id ||
      productosOrdenadosParaBono[0]?.id ||
      ''
    setBonoManualProdId(idInicial)
    setBonoManualFormato('paquete')
    setBonoManualCantidad(1)
    setBusquedaBonoManual('')
    setModalBonoManualAbierto(true)
  }

  const confirmarAgregarBonoManual = (e) => {
    if (e) e.preventDefault()
    if (!onAgregarBonoManual || !bonoManualProdId) return
    const cant = Math.max(1, parseInt(bonoManualCantidad, 10) || 1)
    onAgregarBonoManual({
      producto_id: bonoManualProdId,
      formato: bonoManualFormato === 'botella' ? 'botella' : 'paquete',
      cantidad: cant,
    })
    setModalBonoManualAbierto(false)
  }

  const abrirModalReparto = (itemBono) => {
    if (!itemBono?.clave_bono) return
    const totalMeta =
      Number(itemBono.total_bono_slot) || Number(itemBono.cantidad) || 1
    const lineasMismoSlot = detalles.filter(
      (d) =>
        d.tipo_venta === 'bono_promocion' && d.clave_bono === itemBono.clave_bono
    )

    const mapaInicial = {}
    lineasMismoSlot.forEach((l) => {
      mapaInicial[l.producto_id] =
        (mapaInicial[l.producto_id] || 0) + (Number(l.cantidad) || 0)
    })

    setBorradorReparto(mapaInicial)
    setSlotRepartoAbierto({
      claveBono: itemBono.clave_bono,
      marcaOrigen: itemBono.marca_origen_bono || itemBono.producto_marca || '',
      formatoBono: esBonoEnBotellas(itemBono) ? 'botella' : 'paquete',
      totalMeta,
    })
  }

  const totalAsignadoReparto = useMemo(
    () =>
      Object.values(borradorReparto).reduce(
        (acc, v) => acc + (Number(v) || 0),
        0
      ),
    [borradorReparto]
  )

  const cambiarCantReparto = (prodId, delta) => {
    if (!slotRepartoAbierto) return
    setBorradorReparto((prev) => {
      const actual = Number(prev[prodId]) || 0
      const sumaOtros = Object.entries(prev).reduce(
        (acc, [k, val]) => (k === prodId ? acc : acc + (Number(val) || 0)),
        0
      )
      const maximoPermitido = Math.max(
        0,
        slotRepartoAbierto.totalMeta - sumaOtros
      )
      const nuevo = Math.min(maximoPermitido, Math.max(0, actual + delta))
      const copia = { ...prev }
      if (nuevo <= 0) {
        delete copia[prodId]
      } else {
        copia[prodId] = nuevo
      }
      return copia
    })
  }

  const confirmarRepartoSabores = () => {
    if (!slotRepartoAbierto || !onCambiarSaborBono) return
    onCambiarSaborBono(slotRepartoAbierto.claveBono, {
      reparto: { ...borradorReparto },
    })
    setSlotRepartoAbierto(null)
  }

  const candidatosModalReparto = useMemo(() => {
    if (!slotRepartoAbierto) return []
    const mOrig = (slotRepartoAbierto.marcaOrigen || '').trim().toLowerCase()
    const mismaMarca = []
    const otrasMarcas = []
    productosActivos.forEach((p) => {
      if ((p.marca || '').trim().toLowerCase() === mOrig && mOrig) {
        mismaMarca.push(p)
      } else {
        otrasMarcas.push(p)
      }
    })
    return [...mismaMarca, ...otrasMarcas]
  }, [productosActivos, slotRepartoAbierto])

  const slotsBonoYaMostrados = new Set()

  return (
    <>
      <div className="space-y-2">
        <div className="rounded-xl border border-slate-200/85 dark:border-white/[0.08] overflow-hidden bg-slate-50/40 dark:bg-[#11141B]/70">
          <div className={`${maxHeightClass} overflow-y-auto`}>
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#191D28] border-b border-slate-200/80 dark:border-white/[0.08]">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2 pl-3 pr-2">Bebida</th>
                  <th className="py-2 px-2 text-center">Cant.</th>
                  <th className="py-2 pl-2 pr-1 text-right">Subtotal</th>
                  <th className="py-2 pr-2 w-6" />
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.06] text-xs tabular-nums">
                {detalles.map((item) => {
                  const esBonificacion = item.tipo_venta === 'bono_promocion'
                  const esSurtido = item.tipo_venta === 'paquete_surtido'
                  const esPaquete = item.tipo_venta === 'paquete'
                  const campoAjuste = esPaquete ? 'paquetes' : 'sueltas'

                  // A) FILA DE BONIFICACIÓN MANUAL AGREGADA DESDE "TU PEDIDO" (Editable en sabor, Paq/Bot, cantidad y quitar)
                  if (esBonificacion && item.es_bono_manual_carrito) {
                    const enBotellas = esBonoEnBotellas(item)
                    return (
                      <tr
                        key={item.id_linea}
                        className="bg-amber-500/[0.11] dark:bg-amber-500/[0.13]"
                      >
                        <td className="py-2.5 pl-3 pr-1.5 align-middle">
                          <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1 text-[11px]">
                            <Gift size={12} className="shrink-0" />
                            <span>Bonificación Gratis:</span>
                          </div>

                          {onActualizarBonoManual && productosActivos.length > 0 ? (
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              <select
                                aria-label="Elegir bebida o sabor de bonificación"
                                value={item.producto_id}
                                onChange={(e) =>
                                  onActualizarBonoManual(item.id_bono_manual, {
                                    producto_id: e.target.value,
                                  })
                                }
                                className="max-w-[155px] sm:max-w-[175px] h-7 px-1.5 rounded-lg bg-white dark:bg-[#181C26] border border-amber-400/60 dark:border-amber-500/40 text-[11px] font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                              >
                                {productosOrdenadosParaBono.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.marca ? `${p.marca} · ` : ''}
                                    {nombreConSabor(p)}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                title="Cambiar entre Paquetes o Botellas sueltas"
                                onClick={() =>
                                  onActualizarBonoManual(item.id_bono_manual, {
                                    formato: enBotellas ? 'paquete' : 'botella',
                                  })
                                }
                                className="h-7 px-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-900 dark:text-amber-200 text-[10px] font-extrabold cursor-pointer transition"
                              >
                                {enBotellas ? 'Botellas' : 'Paquetes'}
                              </button>
                            </div>
                          ) : (
                            <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                              {item.producto_nombre}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-1.5 align-middle text-center">
                          {onActualizarBonoManual ? (
                            <div className="inline-flex items-center gap-1 bg-white/80 dark:bg-white/[0.08] rounded-lg p-0.5 border border-amber-400/40">
                              <button
                                type="button"
                                onClick={() => {
                                  if (item.cantidad <= 1) {
                                    onQuitarBonoManual?.(item.id_bono_manual)
                                  } else {
                                    onActualizarBonoManual(item.id_bono_manual, {
                                      cantidad: item.cantidad - 1,
                                    })
                                  }
                                }}
                                className="w-5.5 h-5.5 rounded-md hover:bg-amber-500/20 text-amber-900 dark:text-amber-200 flex items-center justify-center cursor-pointer"
                              >
                                <Minus size={10} />
                              </button>
                              <span className="min-w-[30px] text-center font-extrabold text-amber-800 dark:text-amber-300 text-[11px]">
                                +{item.cantidad} {enBotellas ? 'Bot' : 'Paq'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onActualizarBonoManual(item.id_bono_manual, {
                                    cantidad: item.cantidad + 1,
                                  })
                                }
                                className="w-5.5 h-5.5 rounded-md bg-amber-500/25 hover:bg-amber-500 text-amber-900 dark:text-amber-200 hover:text-slate-950 flex items-center justify-center cursor-pointer"
                              >
                                <Plus size={10} className="stroke-[2.5]" />
                              </button>
                            </div>
                          ) : (
                            <span className="font-extrabold text-amber-700 dark:text-amber-300">
                              +{item.cantidad} {enBotellas ? 'Bot' : 'Paq'} Gratis
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 pl-1 pr-1 text-right font-extrabold text-emerald-700 dark:text-emerald-400 whitespace-nowrap align-middle">
                          Bs 0
                        </td>

                        <td className="py-2.5 pr-2 align-middle text-right">
                          {onQuitarBonoManual && (
                            <button
                              type="button"
                              onClick={() =>
                                onQuitarBonoManual(item.id_bono_manual)
                              }
                              title="Quitar bonificación"
                              className="p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition cursor-pointer"
                            >
                              <X size={13} />
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  }

                  // B) FILA DE BONIFICACIÓN AUTOMÁTICA POR REGLA
                  if (esBonificacion) {
                    const enBotellas = esBonoEnBotellas(item)
                    const etiquetaUnidadGratis = enBotellas
                      ? `+${item.cantidad} Bot Gratis`
                      : `+${item.cantidad} Paq Gratis`

                    const puedeElegirSabor =
                      Boolean(onCambiarSaborBono) &&
                      Boolean(item.clave_bono) &&
                      productosActivos.length > 0

                    const marcaRef = (
                      item.marca_origen_bono ||
                      item.producto_marca ||
                      ''
                    )
                      .trim()
                      .toLowerCase()
                    const prodsMismaMarca = productosActivos.filter(
                      (p) =>
                        marcaRef &&
                        (p.marca || '').trim().toLowerCase() === marcaRef
                    )
                    const prodsOtrasMarcas = productosActivos.filter(
                      (p) =>
                        !marcaRef ||
                        (p.marca || '').trim().toLowerCase() !== marcaRef
                    )

                    const totalSlot =
                      Number(item.total_bono_slot) || Number(item.cantidad) || 1
                    const mostrarBotonRepartir =
                      puedeElegirSabor &&
                      totalSlot > 1 &&
                      productosActivos.length > 1 &&
                      !slotsBonoYaMostrados.has(item.clave_bono)

                    if (item.clave_bono) {
                      slotsBonoYaMostrados.add(item.clave_bono)
                    }

                    return (
                      <tr
                        key={item.id_linea}
                        className="bg-amber-500/[0.10] dark:bg-amber-500/[0.12]"
                      >
                        <td className="py-2.5 pl-3 pr-1.5 align-middle">
                          <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1 text-[11px]">
                            <Gift size={12} className="shrink-0" />
                            <span>Regalo Gratis (elige sabor):</span>
                          </div>

                          {puedeElegirSabor && !item.es_repartido ? (
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <select
                                aria-label="Elegir sabor de bonificación gratis"
                                value={item.producto_id}
                                onChange={(e) =>
                                  onCambiarSaborBono(item.clave_bono, {
                                    productoId: e.target.value,
                                  })
                                }
                                className="max-w-full h-7 px-2 rounded-lg bg-white dark:bg-[#181C26] border border-amber-400/60 dark:border-amber-500/40 text-[11px] font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                              >
                                {prodsMismaMarca.length > 0 && (
                                  <optgroup
                                    label={`Sabores ${
                                      item.marca_origen_bono ||
                                      item.producto_marca
                                    }`}
                                  >
                                    {prodsMismaMarca.map((p) => (
                                      <option key={p.id} value={p.id}>
                                        {nombreConSabor(p)}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                                {prodsOtrasMarcas.length > 0 && (
                                  <optgroup
                                    label={
                                      prodsMismaMarca.length > 0
                                        ? 'Otras bebidas'
                                        : 'Bebidas disponibles'
                                    }
                                  >
                                    {prodsOtrasMarcas.map((p) => (
                                      <option key={p.id} value={p.id}>
                                        {p.marca ? `${p.marca} · ` : ''}
                                        {nombreConSabor(p)}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                              </select>

                              {mostrarBotonRepartir && (
                                <button
                                  type="button"
                                  onClick={() => abrirModalReparto(item)}
                                  className="h-7 px-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-900 dark:text-amber-200 text-[10px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                                >
                                  <SlidersHorizontal size={10} />
                                  <span>Repartir</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {item.producto_nombre}
                              </span>
                              {puedeElegirSabor &&
                                item.es_repartido &&
                                mostrarBotonRepartir && (
                                  <button
                                    type="button"
                                    onClick={() => abrirModalReparto(item)}
                                    className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-900 dark:text-amber-200 text-[10px] font-bold cursor-pointer"
                                  >
                                    Cambiar sabores
                                  </button>
                                )}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-2 text-center font-extrabold text-amber-700 dark:text-amber-300 whitespace-nowrap align-middle">
                          {etiquetaUnidadGratis}
                        </td>

                        <td className="py-2.5 pl-1 pr-1 text-right font-extrabold text-emerald-700 dark:text-emerald-400 whitespace-nowrap align-middle">
                          Bs 0
                        </td>

                        <td className="py-2.5 pr-2" />
                      </tr>
                    )
                  }

                  // C) FILA NORMAL DE VENTA (Paquete, Botella Suelta o Paquete Surtido)
                  return (
                    <tr
                      key={item.id_linea}
                      className="bg-white dark:bg-[#141821] hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-2.5 pl-3 pr-2 align-middle">
                        <div className="font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                          {item.producto_nombre}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                          <span
                            className={`px-1.5 py-0.2 rounded font-bold ${
                              esPaquete
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : esSurtido
                                ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300'
                                : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {esPaquete
                              ? `Paq x${item.unidades_por_paquete}`
                              : esSurtido
                              ? 'Surtido'
                              : 'Botella'}
                          </span>

                          <span className="text-slate-400 dark:text-slate-400">
                            {formatearBsCorto(item.precio_aplicado)}
                          </span>

                          {item.es_mayorista && (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              · Mayor
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-1.5 align-middle text-center">
                        {esSurtido ? (
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                              {item.cantidad} bot
                            </span>
                            {onEditarSurtido && item.grupo_surtido && (
                              <button
                                type="button"
                                onClick={() =>
                                  onEditarSurtido(item.grupo_surtido)
                                }
                                className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                              >
                                Editar
                              </button>
                            )}
                          </div>
                        ) : onCambiarCantidad ? (
                          <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-white/[0.06] rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                onCambiarCantidad(
                                  item.producto_id,
                                  campoAjuste,
                                  item.cantidad - 1
                                )
                              }
                              className="w-6 h-6 rounded-md hover:bg-white dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
                            >
                              <Minus size={11} />
                            </button>
                            <span className="min-w-[20px] text-center font-extrabold text-slate-900 dark:text-white">
                              {item.cantidad}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onCambiarCantidad(
                                  item.producto_id,
                                  campoAjuste,
                                  item.cantidad + 1
                                )
                              }
                              className="w-6 h-6 rounded-md bg-amber-500/20 hover:bg-amber-500 text-amber-700 dark:text-amber-300 hover:text-slate-950 flex items-center justify-center transition cursor-pointer"
                            >
                              <Plus size={11} className="stroke-[2.5]" />
                            </button>
                          </div>
                        ) : (
                          <span className="font-extrabold text-slate-900 dark:text-white">
                            {item.cantidad}
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 pl-1 pr-1 align-middle text-right font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatearBsCorto(item.subtotal)}
                      </td>

                      <td className="py-2.5 pr-2 align-middle text-right">
                        {onQuitarLinea && (
                          <button
                            type="button"
                            onClick={() => onQuitarLinea(item)}
                            title="Quitar del pedido"
                            className="p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* BOTÓN DIRECTO EN "TU PEDIDO": Agregar Bonificación / Regalo Gratis (Paquetes o Botellas a Bs 0) */}
        {onAgregarBonoManual && productosActivos.length > 0 && (
          <button
            type="button"
            onClick={abrirModalNuevoBonoManual}
            className="w-full py-2 px-3 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-dashed border-amber-500/45 text-amber-800 dark:text-amber-300 text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Gift size={14} className="text-amber-500 shrink-0" />
            <span>+ Agregar Bonificación / Regalo (Bs 0)</span>
          </button>
        )}
      </div>

      {/* Modal Directo z-[60]: Agregar Bonificación Gratis (Elige sabor + Por Paquete o Por Botella + Cantidad) */}
      {modalBonoManualAbierto && (
        <div
          onClick={() => setModalBonoManualAbierto(false)}
          className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-white/10 rounded-2xl w-full max-w-md max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="shrink-0 px-4 py-3.5 bg-slate-900 dark:bg-[#11141B] text-white flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2">
                <Gift size={17} className="text-amber-400" />
                <div>
                  <h4 className="text-xs sm:text-sm font-extrabold">
                    Agregar Bonificación Gratis (Bs 0)
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Elige qué sabor entregar y si es por paquete o botellas
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalBonoManualAbierto(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={confirmarAgregarBonoManual}
              className="p-4 space-y-3.5 overflow-y-auto overscroll-contain"
            >
              {/* 1. Elegir Tipo de Entrega: Por Paquete vs Por Botella (Unidad) */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  1. ¿Cómo se entregará la bonificación?
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#11141B] border border-slate-200/70 dark:border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => setBonoManualFormato('paquete')}
                    className={`py-2 px-3 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                      bonoManualFormato === 'paquete'
                        ? 'bg-amber-500 text-slate-950 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Por Paquete
                  </button>
                  <button
                    type="button"
                    onClick={() => setBonoManualFormato('botella')}
                    className={`py-2 px-3 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                      bonoManualFormato === 'botella'
                        ? 'bg-amber-500 text-slate-950 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Por Botella (Unidad)
                  </button>
                </div>
              </div>

              {/* 2. Elegir Bebida / Sabor */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  2. ¿Qué bebida o sabor entregarás?
                </label>

                {productosActivos.length > 5 && (
                  <div className="relative">
                    <Search
                      size={13}
                      className="text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={busquedaBonoManual}
                      onChange={(e) => setBusquedaBonoManual(e.target.value)}
                      placeholder="Filtrar sabor o marca..."
                      className="w-full h-8.5 pl-8 pr-3 rounded-lg bg-slate-50 dark:bg-[#11141B] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}

                <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/[0.06] bg-slate-50/50 dark:bg-[#11141B]">
                  {productosFiltradosModalManual.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-400">
                      No se encontró ese sabor.
                    </div>
                  ) : (
                    productosFiltradosModalManual.map((p) => {
                      const seleccionado = p.id === bonoManualProdId
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setBonoManualProdId(p.id)}
                          className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition cursor-pointer ${
                            seleccionado
                              ? 'bg-amber-500/15 text-amber-900 dark:text-amber-300 font-extrabold'
                              : 'hover:bg-slate-100 dark:hover:bg-white/[0.04] text-slate-800 dark:text-slate-200 font-medium'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{nombreConSabor(p)}</div>
                            <div className="text-[10px] text-slate-400">
                              {p.marca || 'Bebida'} · Pack x
                              {p.unidades_por_paquete || 6}
                            </div>
                          </div>
                          {seleccionado && (
                            <Check
                              size={15}
                              className="text-amber-500 shrink-0 stroke-[2.8]"
                            />
                          )}
                        </button>
                      )
                    })
                  )}
                </div>
              </div>

              {/* 3. Cantidad Gratis */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#11141B] border border-slate-200/80 dark:border-white/10">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Cantidad Gratis
                  </div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    Costo para el cliente: Bs 0
                  </div>
                </div>

                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setBonoManualCantidad((prev) =>
                        Math.max(1, (parseInt(prev, 10) || 1) - 1)
                      )
                    }
                    className="w-9 h-9 rounded-xl bg-slate-200/80 dark:bg-white/10 text-slate-800 dark:text-white flex items-center justify-center cursor-pointer"
                  >
                    <Minus size={15} />
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={bonoManualCantidad}
                    onChange={(e) => setBonoManualCantidad(e.target.value)}
                    className="w-12 h-9 text-center rounded-lg bg-white dark:bg-[#181C26] border border-slate-200 dark:border-white/10 text-sm font-extrabold text-slate-900 dark:text-white tabular-nums focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setBonoManualCantidad(
                        (prev) => (parseInt(prev, 10) || 0) + 1
                      )
                    }
                    className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 font-bold flex items-center justify-center cursor-pointer"
                  >
                    <Plus size={15} className="stroke-[2.5]" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalBonoManualAbierto(false)}
                  className="h-9 px-3.5 rounded-xl bg-slate-100 dark:bg-white/[0.07] text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!bonoManualProdId}
                  className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs disabled:opacity-40 cursor-pointer"
                >
                  <Gift size={14} />
                  <span>
                    Agregar +{Math.max(1, parseInt(bonoManualCantidad, 10) || 1)}{' '}
                    {bonoManualFormato === 'botella'
                      ? parseInt(bonoManualCantidad, 10) === 1
                        ? 'Botella'
                        : 'Botellas'
                      : parseInt(bonoManualCantidad, 10) === 1
                      ? 'Paquete'
                      : 'Paquetes'}{' '}
                    (Bs 0)
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal ligero para repartir bonificación automática en varios sabores cuando ganó > 1 */}
      {slotRepartoAbierto && (
        <div className="fixed inset-0 z-[60] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-4 py-3.5 bg-slate-900 dark:bg-[#11141B] text-white flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2">
                <Gift size={16} className="text-amber-400" />
                <div>
                  <h4 className="text-xs sm:text-sm font-bold">
                    Elegir sabores gratis (+{slotRepartoAbierto.totalMeta}{' '}
                    {slotRepartoAbierto.formatoBono === 'botella'
                      ? 'Botellas'
                      : 'Paquetes'}
                    )
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Asignados: {totalAsignadoReparto} de{' '}
                    {slotRepartoAbierto.totalMeta}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSlotRepartoAbierto(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.06]">
              {candidatosModalReparto.map((p) => {
                const cantAsignada = Number(borradorReparto[p.id]) || 0
                return (
                  <div
                    key={p.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {nombreConSabor(p)}
                      </div>
                      {p.marca && (
                        <div className="text-[10px] text-slate-400">
                          {p.marca}
                        </div>
                      )}
                    </div>

                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => cambiarCantReparto(p.id, -1)}
                        disabled={cantAsignada <= 0}
                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center disabled:opacity-35 cursor-pointer"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="w-6 text-center font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {cantAsignada}
                      </span>
                      <button
                        type="button"
                        onClick={() => cambiarCantReparto(p.id, 1)}
                        disabled={
                          totalAsignadoReparto >= slotRepartoAbierto.totalMeta
                        }
                        className="w-7 h-7 rounded-lg bg-amber-500 text-slate-950 font-bold flex items-center justify-center disabled:opacity-35 cursor-pointer"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="px-4 py-3 bg-slate-50 dark:bg-[#11141B] border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {totalAsignadoReparto === slotRepartoAbierto.totalMeta
                  ? '✓ Completo'
                  : `Faltan elegir ${
                      slotRepartoAbierto.totalMeta - totalAsignadoReparto
                    }`}
              </span>
              <button
                type="button"
                disabled={totalAsignadoReparto !== slotRepartoAbierto.totalMeta}
                onClick={confirmarRepartoSabores}
                className="h-8.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Check size={14} className="stroke-[2.5]" />
                <span>Guardar regalo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
