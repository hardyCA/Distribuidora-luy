import React, { useEffect, useMemo, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import {
  MapPin,
  Navigation,
  MessageCircle,
  Banknote,
  X,
} from 'lucide-react'
import { calcularResumenCargaFisicaDetalles } from '../utils/surtidoHelper'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

const DEFAULT_CENTER = [-17.7833, -63.1821]

export function tieneCoordenadasGpsValidas(clienteObj) {
  if (!clienteObj) return false
  const lat = clienteObj.latitud
  const lng = clienteObj.longitud
  if (lat === null || lat === undefined || lat === '') return false
  if (lng === null || lng === undefined || lng === '') return false
  const nLat = Number(lat)
  const nLng = Number(lng)
  return !Number.isNaN(nLat) && !Number.isNaN(nLng)
}

export function obtenerUrlNavegacionGoogleMaps(clienteObj) {
  if (!tieneCoordenadasGpsValidas(clienteObj)) return null
  return `https://www.google.com/maps/dir/?api=1&destination=${Number(
    clienteObj.latitud
  )},${Number(clienteObj.longitud)}`
}

function AjustarVistaPuntos({ puntos, pedidoEnfocadoId }) {
  const map = useMap()

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
      if (!puntos || puntos.length === 0) return

      if (pedidoEnfocadoId) {
        const enfocado = puntos.find((p) => p.id === pedidoEnfocadoId)
        if (enfocado) {
          map.setView([enfocado.lat, enfocado.lng], 17, { animate: true })
          return
        }
      }

      if (puntos.length === 1) {
        map.setView([puntos[0].lat, puntos[0].lng], 15, { animate: true })
      } else {
        const bounds = L.latLngBounds(puntos.map((p) => [p.lat, p.lng]))
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 })
      }
    }, 120)

    return () => clearTimeout(timer)
  }, [map, puntos, pedidoEnfocadoId])

  return null
}

function formatearBsMapa(n) {
  const val = Number(n) || 0
  return `Bs ${val.toLocaleString('es-BO', {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

/**
 * Mapa interactivo y limpio de Entregas en Ruta para Preventistas y Despacho.
 * Muestra únicamente las entregas activas geolocalizadas con carga física, monto a cobrar
 * y botón directo "Cómo llegar" (navegación GPS paso a paso en Google Maps).
 */
export default function DeliveryRouteMap({
  pedidos = [],
  pedidoEnfocadoId = null,
  onCobrarPedido = null,
  onCerrar = null,
  titulo = 'Mapa de Entregas en Ruta',
}) {
  const markersRef = useRef({})

  const entregasConGps = useMemo(() => {
    return (pedidos || [])
      .filter(
        (p) =>
          p &&
          p.tipo !== 'cotizacion' &&
          tieneCoordenadasGpsValidas(p.clientes)
      )
      .map((ped) => {
        const cli = ped.clientes || {}
        const dets = ped.venta_detalles || []
        const carga = calcularResumenCargaFisicaDetalles(dets)
        return {
          id: ped.id,
          pedido: ped,
          cliente: cli,
          lat: Number(cli.latitud),
          lng: Number(cli.longitud),
          cargaTexto: carga.textoCorto,
          etapa: ped.etapa_ruta || 'pendiente_alistar',
          urlMaps: obtenerUrlNavegacionGoogleMaps(cli),
        }
      })
  }, [pedidos])

  const sinGpsCount = useMemo(() => {
    return (pedidos || []).filter(
      (p) =>
        p &&
        p.tipo !== 'cotizacion' &&
        !tieneCoordenadasGpsValidas(p.clientes)
    ).length
  }, [pedidos])

  useEffect(() => {
    if (!pedidoEnfocadoId) return
    const timer = setTimeout(() => {
      const marker = markersRef.current[pedidoEnfocadoId]
      if (marker) {
        marker.openPopup()
      }
    }, 260)
    return () => clearTimeout(timer)
  }, [pedidoEnfocadoId, entregasConGps])

  const centroInicial =
    entregasConGps.length > 0
      ? [entregasConGps[0].lat, entregasConGps[0].lng]
      : DEFAULT_CENTER

  return (
    <div className="rounded-2xl bg-white dark:bg-[#161922] border border-slate-200/85 dark:border-white/[0.08] shadow-xs overflow-hidden">
      <div className="px-4 py-3 bg-slate-50/80 dark:bg-[#11141B] border-b border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin size={16} className="text-amber-500 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
              {titulo} ({entregasConGps.length} con GPS)
            </h3>
            {sinGpsCount > 0 && (
              <p className="text-[11px] text-slate-400">
                {sinGpsCount}{' '}
                {sinGpsCount === 1
                  ? 'pedido no tiene GPS registrado aún'
                  : 'pedidos no tienen GPS registrado aún'}
              </p>
            )}
          </div>
        </div>

        {onCerrar && (
          <button
            type="button"
            onClick={onCerrar}
            className="h-7 px-2.5 rounded-lg bg-slate-200/70 dark:bg-white/[0.08] hover:bg-slate-300/70 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <X size={13} />
            <span>Cerrar mapa</span>
          </button>
        )}
      </div>

      {entregasConGps.length === 0 ? (
        <div className="p-8 text-center space-y-1.5">
          <MapPin className="w-7 h-7 text-slate-400 mx-auto" />
          <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
            Ninguna de las entregas en vista tiene ubicación GPS registrada
          </div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Captura el GPS del cliente al crearlo o edítalo desde Clientes y Mapa para ver aquí los pines de entrega.
          </p>
        </div>
      ) : (
        <div className="h-[54vh] min-h-[340px] w-full relative z-10">
          <MapContainer
            center={centroInicial}
            zoom={14}
            scrollWheelZoom={true}
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <AjustarVistaPuntos
              puntos={entregasConGps}
              pedidoEnfocadoId={pedidoEnfocadoId}
            />

            {entregasConGps.map((item) => {
              const { pedido, cliente, cargaTexto, etapa, urlMaps } = item
              const telDigitos = String(cliente.telefono || '').replace(
                /\D/g,
                ''
              )
              const numWa =
                telDigitos.length === 8 ? `591${telDigitos}` : telDigitos
              const urlWa = numWa
                ? `https://wa.me/${numWa}?text=${encodeURIComponent(
                    `Hola *${cliente.nombre}*, estamos en camino para entregarle su pedido (${cargaTexto}).`
                  )}`
                : null

              const etiquetaEtapa =
                etapa === 'entregado_preventista'
                  ? '2. En Camión · Listo para Entregar'
                  : etapa === 'cobrado_preventista'
                  ? '3. Entregado y Cobrado'
                  : etapa === 'rendido_dueno'
                  ? '4. Finalizado'
                  : '1. Pendiente en Tienda'

              return (
                <Marker
                  key={item.id}
                  position={[item.lat, item.lng]}
                  ref={(el) => {
                    if (el) markersRef.current[item.id] = el
                  }}
                >
                  <Popup minWidth={235}>
                    <div className="space-y-2 py-0.5">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
                          {etiquetaEtapa}
                        </div>
                        <div className="font-extrabold text-slate-900 text-sm leading-snug">
                          {cliente.nombre || 'Cliente'}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {cliente.direccion || 'Sin referencia escrita'}
                        </div>
                      </div>

                      <div className="p-2 rounded-lg bg-slate-100 flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-700">
                          Carga: {cargaTexto}
                        </span>
                        <span className="font-black text-slate-900">
                          {formatearBsMapa(pedido.total)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {urlMaps && (
                          <a
                            href={urlMaps}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-blue-600 !text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 no-underline"
                          >
                            <Navigation className="w-3 h-3" />
                            <span>Cómo llegar</span>
                          </a>
                        )}

                        {urlWa && (
                          <a
                            href={urlWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-1.5 px-2.5 rounded-lg bg-emerald-600 !text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 no-underline"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>Avisar</span>
                          </a>
                        )}

                        {onCobrarPedido &&
                          !pedido.esOffline &&
                          etapa === 'entregado_preventista' && (
                            <button
                              type="button"
                              onClick={() => onCobrarPedido(pedido)}
                              className="w-full mt-0.5 py-1.5 px-3 rounded-lg bg-amber-500 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              <span>Entregar y Cobrar</span>
                            </button>
                          )}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              )
            })}
          </MapContainer>
        </div>
      )}
    </div>
  )
}
