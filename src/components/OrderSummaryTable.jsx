import React, { useState, useMemo } from 'react'
import { Minus, Plus, X, Gift, SlidersHorizontal, Check } from 'lucide-react'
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
  const paqFisicos = (Number(totalPaquetes) || 0) + (Number(totalPaquetesGratis) || 0)
  const botFisicas =
    (Number(totalBotellasSueltas) || 0) + (Number(totalBotellasGratis) || 0)
  const partes = []

  if (paqFisicos > 0) {
    if (totalPaquetesGratis > 0 && totalPaquetes > 0) {
      partes.push(`${paqFisicos} Paq (${totalPaquetes}+${totalPaquetesGratis} gratis)`)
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
 * Permite leer de un vistazo: Producto | Formato y Cantidad (- / +) | Subtotal | Quitar,
 * e incluye selector directo del sabor/bebida para bonificaciones gratis (Paquetes o Botellas).
 */
export default function OrderSummaryTable({
  detalles = [],
  productosDisponibles = [],
  eleccionesBono = {},
  onCambiarSaborBono,
  onCambiarCantidad,
  onQuitarLinea,
  onEditarSurtido,
  maxHeightClass = 'max-h-80',
}) {
  // Estado para modal ligero de repartir sabores cuando ganó >1 unidad gratis
  const [slotRepartoAbierto, setSlotRepartoAbierto] = useState(null)
  const [borradorReparto, setBorradorReparto] = useState({})

  const productosActivos = useMemo(
    () => (productosDisponibles || []).filter((p) => p && p.activo !== false),
    [productosDisponibles]
  )

  const abrirModalReparto = (itemBono) => {
    if (!itemBono?.clave_bono) return
    const totalMeta = Number(itemBono.total_bono_slot) || Number(itemBono.cantidad) || 1
    const lineasMismoSlot = detalles.filter(
      (d) => d.tipo_venta === 'bono_promocion' && d.clave_bono === itemBono.clave_bono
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
      const maximoPermitido = Math.max(0, slotRepartoAbierto.totalMeta - sumaOtros)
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

  // Opciones ordenadas para el modal de reparto (primero la marca comprada, luego el resto)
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

  // Para no repetir el botón "Repartir" en cada sub-línea cuando ya está repartido
  const slotsBonoYaMostrados = new Set()

  return (
    <>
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

                  const totalSlot = Number(item.total_bono_slot) || Number(item.cantidad) || 1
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
                                    item.marca_origen_bono || item.producto_marca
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
                            {puedeElegirSabor && item.es_repartido && mostrarBotonRepartir && (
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

                return (
                  <tr
                    key={item.id_linea}
                    className="bg-white dark:bg-[#141821] hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    {/* Columna 1: Bebida + Etiqueta clara de Formato + Precio unitario */}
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

                    {/* Columna 2: Control directo de Cantidad (- N +) */}
                    <td className="py-2.5 px-1.5 align-middle text-center">
                      {esSurtido ? (
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                            {item.cantidad} bot
                          </span>
                          {onEditarSurtido && item.grupo_surtido && (
                            <button
                              type="button"
                              onClick={() => onEditarSurtido(item.grupo_surtido)}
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

                    {/* Columna 3: Subtotal alineado */}
                    <td className="py-2.5 pl-1 pr-1 align-middle text-right font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatearBsCorto(item.subtotal)}
                    </td>

                    {/* Columna 4: Quitar fila */}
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

      {/* Modal ligero para repartir bonificación gratis en varios sabores cuando ganó > 1 */}
      {slotRepartoAbierto && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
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
