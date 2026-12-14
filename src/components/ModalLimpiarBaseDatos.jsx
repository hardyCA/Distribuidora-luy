import React, { useState } from 'react'
import {
  Trash2,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  X,
  RefreshCw,
  Warehouse,
  Database,
} from 'lucide-react'
import { limpiarBaseDatosSistema } from '../lib/supabase'
import { limpiarCacheOfflineLocal } from '../lib/offlineDb'

/**
 * Modal de Limpieza Segura para Paso a Producción (EXCLUSIVO ADMIN).
 * Permite elegir entre:
 * 1) Limpiar solo Stocks (dejarlos en 0) + Ventas/Pedidos/Movimientos (conservando Productos, Marcas y Usuarios).
 * 2) Limpiar TODO completo desde cero (conservando únicamente Usuarios, Contraseñas y Roles).
 */
export default function ModalLimpiarBaseDatos({
  abierto = false,
  onCerrar,
  onLimpiezaExitosa,
}) {
  const [modo, setModo] = useState('solo_operaciones_y_stock') // 'solo_operaciones_y_stock' | 'todo_menos_usuarios'
  const [borrarClientesEnParcial, setBorrarClientesEnParcial] = useState(false)
  const [palabraConfirmacion, setPalabraConfirmacion] = useState('')
  const [ejecutando, setEjecutando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [resultadoFinal, setResultadoFinal] = useState(null)

  if (!abierto) return null

  const confirmacionValida =
    palabraConfirmacion.trim().toUpperCase() === 'LIMPIAR'

  const cerrarModal = () => {
    if (ejecutando) return
    setPalabraConfirmacion('')
    setErrorMsg('')
    setResultadoFinal(null)
    onCerrar?.()
  }

  const ejecutarLimpieza = async (e) => {
    e.preventDefault()
    if (!confirmacionValida || ejecutando) return

    setEjecutando(true)
    setErrorMsg('')
    try {
      const esTotal = modo === 'todo_menos_usuarios'
      const res = await limpiarBaseDatosSistema({
        modo,
        borrarClientes: esTotal ? true : borrarClientesEnParcial,
      })

      await limpiarCacheOfflineLocal({
        esLimpiezaTotal: esTotal,
        borrarClientes: esTotal ? true : borrarClientesEnParcial,
      })

      setResultadoFinal(res)
      setPalabraConfirmacion('')
      if (onLimpiezaExitosa) {
        await onLimpiezaExitosa(res)
      }
    } catch (err) {
      setErrorMsg(
        err.message || 'Ocurrió un error al limpiar la base de datos.'
      )
    } finally {
      setEjecutando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-[#161922] border border-slate-200 dark:border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
        {/* Cabecera */}
        <div className="px-5 py-4 bg-slate-900 dark:bg-[#11141B] text-white flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-500/20 border border-red-500/30 text-red-400 flex items-center justify-center shrink-0">
              <Trash2 size={17} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold">
                Limpiar Base de Datos para Producción
              </h3>
              <p className="text-[11px] text-slate-400">
                Los usuarios, accesos y roles siempre se conservan intactos
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={cerrarModal}
            disabled={ejecutando}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer disabled:opacity-40"
          >
            <X size={17} />
          </button>
        </div>

        {resultadoFinal ? (
          /* Vista de éxito verificado */
          <div className="p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center mx-auto">
              <CheckCircle2 size={26} />
            </div>

            <div className="space-y-1">
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                ¡Limpieza Completada con Éxito!
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {resultadoFinal.modo === 'todo_menos_usuarios'
                  ? 'Todo el sistema quedó limpio en 0 registros listo para producción.'
                  : 'Todos los stocks quedaron en 0 y se limpiaron ventas, pedidos y movimientos.'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-800 dark:text-emerald-300 font-semibold space-y-1 text-left">
              <div className="flex items-center gap-2">
                <ShieldCheck size={15} className="shrink-0" />
                <span>
                  Usuarios y roles conservados intactos:{' '}
                  <strong>{resultadoFinal.usuariosConservados}</strong>
                </span>
              </div>
              <div className="text-[11px] opacity-90 pl-6">
                Tablas dejadas en 0:{' '}
                {resultadoFinal.tablasLimpiadas?.join(', ')}
              </div>
            </div>

            <button
              type="button"
              onClick={cerrarModal}
              className="w-full h-10 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-extrabold cursor-pointer transition"
            >
              Entendido, continuar
            </button>
          </div>
        ) : (
          <form
            onSubmit={ejecutarLimpieza}
            className="p-5 space-y-4 max-h-[84vh] overflow-y-auto"
          >
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/30 text-xs text-red-700 dark:text-red-300 font-semibold flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Selección clara de los 2 Modos pedidos */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                1. Elige qué deseas limpiar
              </label>

              {/* OPCIÓN 1: SOLO STOCKS Y VENTAS (CONSERVA PRODUCTOS Y USUARIOS) */}
              <button
                type="button"
                onClick={() => setModo('solo_operaciones_y_stock')}
                className={`w-full text-left p-3.5 rounded-xl border-2 transition cursor-pointer ${
                  modo === 'solo_operaciones_y_stock'
                    ? 'border-amber-500 bg-amber-500/[0.08]'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Warehouse
                    size={18}
                    className={
                      modo === 'solo_operaciones_y_stock'
                        ? 'text-amber-500 shrink-0 mt-0.5'
                        : 'text-slate-400 shrink-0 mt-0.5'
                    }
                  />
                  <div className="space-y-1">
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                      Opción 1: Reiniciar todos los Stocks a 0 y borrar Ventas/Pedidos
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Deja el stock de todos los productos en <strong>0</strong>{' '}
                      (Almacén y Tienda) y limpia preventas, ventas, créditos y
                      movimientos.{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        Conserva Usuarios, Marcas, Productos, Precios y Fotos.
                      </strong>
                    </p>
                  </div>
                </div>
              </button>

              {modo === 'solo_operaciones_y_stock' && (
                <label className="flex items-center gap-2 pl-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={borrarClientesEnParcial}
                    onChange={(e) =>
                      setBorrarClientesEnParcial(e.target.checked)
                    }
                    className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                  />
                  <span>También limpiar los clientes de prueba registrados</span>
                </label>
              )}

              {/* OPCIÓN 2: LIMPIAR TODO COMPLETO MENOS USUARIOS */}
              <button
                type="button"
                onClick={() => setModo('todo_menos_usuarios')}
                className={`w-full text-left p-3.5 rounded-xl border-2 transition cursor-pointer ${
                  modo === 'todo_menos_usuarios'
                    ? 'border-red-500 bg-red-500/[0.08]'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Database
                    size={18}
                    className={
                      modo === 'todo_menos_usuarios'
                        ? 'text-red-500 shrink-0 mt-0.5'
                        : 'text-slate-400 shrink-0 mt-0.5'
                    }
                  />
                  <div className="space-y-1">
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                      Opción 2: Limpiar TODO Completo (Menos Usuarios y Roles)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Borra absolutamente todo: stocks, ventas, pedidos,
                      créditos, movimientos, clientes, productos y marcas.{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        Solo conserva intactos los Usuarios, Contraseñas y Roles.
                      </strong>
                    </p>
                  </div>
                </div>
              </button>
            </div>

            {/* Garantía visible */}
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
              <ShieldCheck size={16} className="shrink-0 text-emerald-500" />
              <span>
                Tus usuarios (Admin, Almacén, Caja y Preventistas) NO se
                borrarán ni perderán sus accesos.
              </span>
            </div>

            {/* Campo de seguridad anti-accidentes */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                2. Para confirmar, escribe la palabra{' '}
                <span className="text-red-500 font-black">LIMPIAR</span>:
              </label>
              <input
                type="text"
                value={palabraConfirmacion}
                onChange={(e) => setPalabraConfirmacion(e.target.value)}
                placeholder="Escribe LIMPIAR aquí"
                autoComplete="off"
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#11141B] border border-slate-200 dark:border-white/10 text-sm font-extrabold tracking-wider text-slate-900 dark:text-white placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:border-red-500"
              />
            </div>

            {/* Acciones finales */}
            <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={cerrarModal}
                disabled={ejecutando}
                className="h-9.5 px-4 rounded-xl bg-slate-100 dark:bg-white/[0.07] text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={!confirmacionValida || ejecutando}
                className="h-9.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                {ejecutando ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Limpiando base de datos...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>
                      {modo === 'todo_menos_usuarios'
                        ? 'Limpiar Todo (Menos Usuarios)'
                        : 'Reiniciar Stocks y Ventas'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
