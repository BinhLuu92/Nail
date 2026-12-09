'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
  Camera,
  CheckCircle2,
  X,
  AlertCircle,
  Clock,
  User,
  RotateCcw,
  Loader2,
} from 'lucide-react'
import { compressImage } from '@/lib/image-utils'
import {
  WORK_SHIFT_CONFIG,
  WORK_SHIFT_SELECTABLE_KEYS,
  getDefaultWorkShift,
  type WorkShiftKey,
} from '@/lib/attendance-shifts'

interface CheckInModalProps {
  isOpen: boolean
  onClose: () => void
  staffId: string
  staffName: string
  mode: 'check_in' | 'check_out'
  shiftInfo?: string
  initialCa?: WorkShiftKey
  onConfirm: (imageUrl: string, note?: string, selectedCa?: WorkShiftKey) => Promise<void> | void
}

export function CheckInModal(props: CheckInModalProps) {
  if (!props.isOpen) return null
  return (
    <CheckInModalContent
      key={`${props.staffId}-${props.mode}-${props.initialCa ?? ''}`}
      {...props}
    />
  )
}

function CheckInModalContent({
  onClose,
  staffId,
  staffName,
  mode,
  shiftInfo,
  initialCa,
  onConfirm,
}: CheckInModalProps) {
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [selectedCa, setSelectedCa] = useState<WorkShiftKey>(() => initialCa ?? getDefaultWorkShift())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [currentTime, setCurrentTime] = useState<string>('')
  const [cameraActive, setCameraActive] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const [isStartingCamera, setIsStartingCamera] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const cameraInputRef = useRef<HTMLInputElement | null>(null)
  const cameraRequestIdRef = useRef(0)

  // Clock timer
  useEffect(() => {
    const updateTime = () => {
      const now = new Date()
      setCurrentTime(
        now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
        ' - ' +
        now.toLocaleDateString('vi-VN')
      )
    }
    const initTimer = setTimeout(updateTime, 0)
    const timer = setInterval(updateTime, 1000)
    return () => {
      clearTimeout(initTimer)
      clearInterval(timer)
    }
  }, [])

  // Stop camera cleanly
  const stopCamera = useCallback(() => {
    cameraRequestIdRef.current += 1
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
    setVideoReady(false)
    setIsStartingCamera(false)
  }, [])

  const handleCloseModal = useCallback(() => {
    if (isSubmitting) return
    stopCamera()
    onClose()
  }, [isSubmitting, stopCamera, onClose])

  // Hỗ trợ đóng modal bằng phím Escape giống ConfirmDialog
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleCloseModal])

  const handleStartCamera = useCallback(async () => {
    const requestId = ++cameraRequestIdRef.current
    try {
      setErrorMsg(null)
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
      setCameraActive(false)
      setVideoReady(false)

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent
        )
        if (isMobile) {
          cameraInputRef.current?.click()
          return
        }
        setErrorMsg('Trình duyệt không hỗ trợ bật camera trực tiếp. Vui lòng dùng trình duyệt hỗ trợ HTTPS/Camera.')
        return
      }

      setIsStartingCamera(true)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })

      if (cameraRequestIdRef.current !== requestId) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      streamRef.current = stream
      setCameraActive(true)
    } catch (err: unknown) {
      if (cameraRequestIdRef.current !== requestId) return
      console.warn('Camera stream error:', err)
      const errName = err instanceof Error ? err.name : ''
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setErrorMsg('Chưa có quyền truy cập Camera. Vui lòng cấp quyền Camera cho trình duyệt rồi bấm "Bật Camera Chụp".')
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setErrorMsg('Không tìm thấy thiết bị Camera. Chấm công chỉ hỗ trợ chụp ảnh trực tiếp từ Camera.')
      } else {
        setErrorMsg('Không thể khởi động Camera trực tiếp. Vui lòng kiểm tra thiết bị hoặc quyền Camera rồi thử lại.')
      }
    } finally {
      if (cameraRequestIdRef.current === requestId) {
        setIsStartingCamera(false)
      }
    }
  }, [])

  // Gắn MediaStream vào thẻ video ngay khi cameraActive bật lên
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
      videoRef.current.play().catch((err) => {
        console.warn('Video play error:', err)
      })
    }
  }, [cameraActive])

  // Tự động bật camera trực tiếp khi mở modal, dọn dẹp khi đóng
  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) {
        void handleStartCamera()
      }
    })
    return () => {
      cancelled = true
      cameraRequestIdRef.current += 1
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
    }
  }, [handleStartCamera])

  const handleCaptureFromStream = () => {
    const video = videoRef.current
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setErrorMsg('Camera đang lấy khung hình, vui lòng đợi 1 giây rồi chụp lại.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (ctx) {
      // Lật ngang ảnh chụp trên canvas để khớp 100% với góc nhìn gương (mirror) của camera trước
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const dataUrl = canvas.toDataURL('image/jpeg', 0.75)
      setImagePreview(dataUrl)
      stopCamera()
    }
  }

  const handleNativeCameraChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      setErrorMsg(null)
      stopCamera()
      const compressedDataUrl = await compressImage(file, 800, 0.75)
      setImagePreview(compressedDataUrl)
    } catch {
      setErrorMsg('Không thể xử lý ảnh chụp. Vui lòng chụp lại.')
    }
  }

  const handleSubmit = async () => {
    if (!imagePreview) {
      setErrorMsg('Quy định bắt buộc phải có ảnh xác thực check-in / check-out!')
      return
    }

    setIsSubmitting(true)
    setErrorMsg(null)

    try {
      // Upload image to server
      const res = await fetch('/api/cham-cong/upload-anh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: imagePreview,
          nhan_vien_id: staffId,
          type: mode,
        }),
      })

      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi tải ảnh lên máy chủ')
      }

      const uploadedUrl = data.url
      await onConfirm(uploadedUrl, note.trim() || undefined, selectedCa)
      stopCamera()
      onClose()
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Có lỗi xảy ra khi xác nhận chấm công')
    } finally {
      setIsSubmitting(false)
    }
  }

  const isCheckIn = mode === 'check_in'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={handleCloseModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkin-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[95vh]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow-xs ${isCheckIn
                  ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
                  : 'bg-gradient-to-br from-amber-500 to-rose-600'
                }`}
            >
              {isCheckIn ? <Camera className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
            </div>
            <div>
              <h3 id="checkin-modal-title" className="text-sm font-bold text-slate-900 dark:text-white">
                {isCheckIn ? 'Xác Nhận Check-In Vào Ca' : 'Xác Nhận Check-Out Tan Ca'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Quy định bắt buộc chụp ảnh trực tiếp xác thực
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            disabled={isSubmitting}
            aria-label="Đóng hộp thoại"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Thông tin nhân viên & thời gian */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-[10px] text-slate-400 block font-semibold uppercase">Nhân viên</span>
              <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 mt-0.5">
                <User className="w-3.5 h-3.5 text-brand-gold" />
                <span className="truncate">{staffName}</span>
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-semibold uppercase">Thời điểm hiện tại</span>
              <span className="font-bold text-slate-800 dark:text-slate-100 font-mono flex items-center gap-1.5 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-emerald-500" />
                <span className="truncate">{currentTime || '...'}</span>
              </span>
            </div>
            {/* Lịch phân ca: Dropdown Ca Sáng - Ca Chiều theo cấu hình dùng chung */}
            <div className="col-span-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase">
                  Lịch phân ca{shiftInfo ? ` (Đã xếp: ${shiftInfo})` : ''}:
                </label>
                <span className="font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                  {WORK_SHIFT_CONFIG[selectedCa].rangeText}
                </span>
              </div>
              <div className="relative">
                <select
                  value={selectedCa}
                  onChange={(e) => setSelectedCa(e.target.value as WorkShiftKey)}
                  disabled={!isCheckIn}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/20 cursor-pointer disabled:opacity-70"
                >
                  {WORK_SHIFT_SELECTABLE_KEYS.map((key) => {
                    const spec = WORK_SHIFT_CONFIG[key]
                    return (
                      <option key={key} value={key}>
                        {spec.emoji} {spec.label} ({spec.rangeText})
                      </option>
                    )
                  })}
                </select>
              </div>
            </div>
          </div>

          {/* Vùng Live Camera Stream hoặc Preview Ảnh */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Ảnh xác thực {isCheckIn ? 'vào ca' : 'tan ca'} <span className="text-rose-500">* (Bắt buộc)</span>
            </label>

            {/* Live Camera Stream View */}
            {cameraActive && (
              <div className="relative rounded-xl overflow-hidden border border-emerald-500 bg-black aspect-4/3 flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  onLoadedData={() => setVideoReady(true)}
                  style={{ transform: 'scaleX(-1)' }}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={!videoReady}
                    onClick={handleCaptureFromStream}
                    className="px-4 py-2 rounded-full bg-white text-slate-900 font-bold text-xs shadow-lg hover:bg-slate-100 flex items-center gap-2 cursor-pointer active:scale-95 transition-all disabled:opacity-50 disabled:cursor-wait"
                  >
                    <div className="w-3 h-3 rounded-full bg-rose-500 animate-ping" />
                    <span>{videoReady ? 'CHỤP ẢNH NGAY' : 'ĐANG MỞ CAMERA...'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="p-2 rounded-full bg-slate-800/80 text-white text-xs hover:bg-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Preview Ảnh Đã Chụp */}
            {!cameraActive && imagePreview && (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 aspect-4/3 flex items-center justify-center group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imagePreview} alt="Check-in preview" className="w-full h-full object-cover" />
                <div className="absolute top-2 right-2 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/90 text-white text-[10px] font-bold flex items-center gap-1 shadow-xs">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Đã chụp ảnh</span>
                  </span>
                </div>
                <div className="absolute bottom-2 inset-x-2 flex items-center justify-center gap-2 opacity-90 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => {
                      setImagePreview(null)
                      handleStartCamera()
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900/80 text-white text-xs font-semibold hover:bg-slate-900 flex items-center gap-1.5 cursor-pointer backdrop-blur-xs"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Chụp lại</span>
                  </button>
                </div>
              </div>
            )}

            {/* Chế độ chụp trực tiếp khi camera đang khởi tạo hoặc chưa bật */}
            {!cameraActive && !imagePreview && (
              <div className="p-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-center bg-slate-50/50 dark:bg-slate-800/30 aspect-4/3 flex flex-col items-center justify-center gap-3">
                {isStartingCamera ? (
                  <>
                    <div className="w-12 h-12 rounded-full bg-amber-500/10 text-brand-gold flex items-center justify-center">
                      <Loader2 className="w-6 h-6 animate-spin" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Đang mở camera trực tiếp...
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Vui lòng cho phép quyền truy cập Camera nếu trình duyệt hỏi
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-full bg-amber-500/10 text-brand-gold flex items-center justify-center">
                      <Camera className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Chụp ảnh trực tiếp từ camera
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Ảnh selfie hoặc ảnh đồng phục tại nơi làm việc
                      </p>
                    </div>

                    <div className="flex items-center justify-center pt-1 w-full max-w-[220px]">
                      <button
                        type="button"
                        onClick={handleStartCamera}
                        className="w-full px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs hover:bg-slate-800 flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-95 transition-all"
                      >
                        <Camera className="w-3.5 h-3.5 text-brand-gold" />
                        <span>Bật Camera Chụp</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Native Mobile Camera Input (chỉ fallback khi thiết bị di động không hỗ trợ getUserMedia) */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="user"
              className="hidden"
              onChange={handleNativeCameraChange}
            />
          </div>

          {/* Ghi chú thêm */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Ghi chú thêm (không bắt buộc):
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Đi muộn do kẹt xe, làm thêm giờ..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/20"
            />
          </div>

          {/* Error Message Alert */}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleCloseModal}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            Hủy Bỏ
          </button>

          <button
            type="button"
            disabled={!imagePreview || isSubmitting}
            onClick={handleSubmit}
            className={`px-5 py-2 rounded-xl text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed ${isCheckIn
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700'
                : 'bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700'
              }`}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Đang tải ảnh & lưu...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{isCheckIn ? 'XÁC NHẬN CHECK-IN' : 'XÁC NHẬN CHECK-OUT'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

