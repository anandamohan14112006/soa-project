import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import api from '../api/client.js'
import { formatINR, getErrorMessage } from '../utils/helpers.js'
import Layout from '../components/Layout.jsx'
import {
  Send,
  Wallet,
  AlertTriangle,
  CheckCircle,
  ArrowRight,
} from 'lucide-react'

export default function SendMoney() {
  const { userId } = useAuth()
  const toast = useToast()
  const [receiverId, setReceiverId] = useState('')
  const [amount, setAmount] = useState('')
  const [wallet, setWallet] = useState(null)
  const [loading, setLoading] = useState(false)
  const [fetchingWallet, setFetchingWallet] = useState(true)
  const [showConfirm, setShowConfirm] = useState(false)
  const [result, setResult] = useState(null)

  useEffect(() => {
    const fetchWallet = async () => {
      try {
        const res = await api.get(`/api/wallets/user/${userId}`)
        setWallet(res.data)
      } catch (err) {
        toast.error('Failed to load wallet')
      } finally {
        setFetchingWallet(false)
      }
    }
    if (userId) fetchWallet()
  }, [userId])

  const validate = () => {
    const rid = Number(receiverId)
    if (!rid || rid <= 0) {
      toast.error('Enter a valid receiver User ID')
      return false
    }
    if (rid === userId) {
      toast.error('You cannot send money to yourself')
      return false
    }
    const amt = parseFloat(amount)
    if (!amt || amt < 0.01) {
      toast.error('Amount must be at least ₹0.01')
      return false
    }
    if (wallet && amt > parseFloat(wallet.balance)) {
      toast.info('Warning: Amount exceeds your displayed balance')
    }
    return true
  }

  const handleReview = (e) => {
    e.preventDefault()
    if (!validate()) return
    setShowConfirm(true)
  }

  const handleTransfer = async () => {
    setLoading(true)
    setResult(null)
    try {
      const res = await api.post('/api/transactions/transfer', {
        senderUserId: userId,
        receiverUserId: Number(receiverId),
        amount: parseFloat(amount),
      })
      setResult({ success: true, data: res.data })
      toast.success('Transfer successful!')
      // Refresh wallet balance
      const wRes = await api.get(`/api/wallets/user/${userId}`)
      setWallet(wRes.data)
    } catch (err) {
      setResult({ success: false, message: getErrorMessage(err) })
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
      setShowConfirm(false)
    }
  }

  const handleReset = () => {
    setReceiverId('')
    setAmount('')
    setResult(null)
    setShowConfirm(false)
  }

  if (fetchingWallet) {
    return (
      <Layout>
        <div className="loading-screen">
          <div className="spinner" style={{ width: 40, height: 40 }} />
          <p className="text-slate-400">Loading wallet...</p>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="max-w-xl mx-auto space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Send Money</h1>
          <p className="text-slate-400 mt-1">Transfer funds to another PayVault user</p>
        </div>

        {/* Balance Strip */}
        <div className="glass-card p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'rgba(6,182,212,0.12)' }}
            >
              <Wallet size={20} style={{ color: '#22d3ee' }} />
            </div>
            <div>
              <p className="text-xs text-slate-500">Available Balance</p>
              <p className="text-lg font-bold text-white">
                {formatINR(wallet?.balance || 0)}
              </p>
            </div>
          </div>
        </div>

        {/* Result message */}
        {result && (
          <div className={`glass-card p-6 text-center ${result.success ? '' : ''}`}
            style={{
              borderColor: result.success
                ? 'rgba(16,185,129,0.3)'
                : 'rgba(244,63,94,0.3)',
            }}
          >
            {result.success ? (
              <>
                <CheckCircle size={48} className="mx-auto mb-3" style={{ color: '#34d399' }} />
                <p className="text-lg font-semibold text-white mb-1">Transfer Successful!</p>
                <p className="text-slate-400 text-sm">
                  {formatINR(result.data.amount)} sent to User #{result.data.receiverUserId}
                </p>
                <p className="text-xs text-slate-500 mt-1">Transaction ID: #{result.data.id}</p>
                <button onClick={handleReset} className="btn-primary mt-4">
                  Send Another
                </button>
              </>
            ) : (
              <>
                <AlertTriangle size={48} className="mx-auto mb-3" style={{ color: '#fb7185' }} />
                <p className="text-lg font-semibold text-white mb-1">Transfer Failed</p>
                <p className="text-sm" style={{ color: '#fb7185' }}>{result.message}</p>
                <button onClick={handleReset} className="btn-secondary mt-4">
                  Try Again
                </button>
              </>
            )}
          </div>
        )}

        {/* Transfer Form */}
        {!result && (
          <form onSubmit={handleReview} className="glass-card p-6 space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Receiver User ID
              </label>
              <input
                id="send-receiver-id"
                type="number"
                className="pv-input"
                placeholder="Enter the recipient's User ID"
                value={receiverId}
                onChange={(e) => setReceiverId(e.target.value)}
                disabled={loading}
                min="1"
              />
              <p className="text-xs text-slate-500 mt-1">
                Ask the recipient for their User ID (shown in their dashboard)
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Amount (INR)
              </label>
              <input
                id="send-amount"
                type="number"
                className="pv-input"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={loading}
                min="0.01"
                step="0.01"
              />
            </div>

            <button
              id="send-review"
              type="submit"
              className="btn-primary w-full"
              disabled={loading}
            >
              <ArrowRight size={18} />
              Review Transfer
            </button>
          </form>
        )}

        {/* Confirmation Modal */}
        {showConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
            style={{ background: 'rgba(3,7,18,0.8)', backdropFilter: 'blur(8px)' }}
          >
            <div className="glass-card p-8 w-full max-w-md animate-slide-up text-center"
              style={{ borderColor: 'rgba(6,182,212,0.3)' }}
            >
              <Send size={40} className="mx-auto mb-4" style={{ color: '#22d3ee' }} />
              <h3 className="text-xl font-bold text-white mb-4">Confirm Transfer</h3>

              <div className="space-y-3 mb-6 text-left p-4 rounded-xl"
                style={{ background: 'rgba(10,15,30,0.6)' }}
              >
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">To</span>
                  <span className="text-white font-medium">User #{receiverId}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Amount</span>
                  <span className="text-white font-medium">{formatINR(parseFloat(amount))}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">From</span>
                  <span className="text-white font-medium">Your Wallet</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowConfirm(false)}
                  className="btn-secondary flex-1"
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  id="send-confirm"
                  onClick={handleTransfer}
                  className="btn-primary flex-1"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send size={16} />
                      Confirm
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}
