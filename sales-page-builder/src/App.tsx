import { useState, useRef, useEffect } from 'react'
import { Send, Smartphone, Monitor, Download, Code, Loader2, Copy, Trash2, QrCode, X, Undo, Redo, History, Share2, Link as LinkIcon, FileCode } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { QRCodeSVG } from 'qrcode.react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import LZString from 'lz-string'
import { generatePageCode } from './lib/ai'

// Mock types
interface Message {
  role: 'user' | 'assistant'
  content: string
}

function App() {
  // --- Preview Mode Logic ---
  const [previewModeCode, setPreviewModeCode] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('mode') === 'preview' && params.get('code')) {
      try {
        const compressed = params.get('code')
        const decompressed = LZString.decompressFromEncodedURIComponent(compressed!)
        if (decompressed) {
          setPreviewModeCode(decompressed)
          return
        }
      } catch (e) {
        console.error('Failed to decompress code', e)
      }
    }
  }, [])

  if (previewModeCode !== null) {
    return (
      <div className="w-full h-screen bg-white">
        <iframe 
          srcDoc={previewModeCode}
          className="w-full h-full border-none"
          title="Mobile Preview"
          sandbox="allow-scripts allow-modals allow-forms allow-popups"
        />
      </div>
    )
  }

  // --- Main App Logic ---
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  
  // Load from local storage or use default
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem('chat_messages')
    return saved ? JSON.parse(saved) : [
      { role: 'assistant', content: '你好！我是你的专属前端搭建助手。请告诉我你想做什么？例如：“帮我做一个房贷计算器”。' }
    ]
  })
  
  // Code History for Undo/Redo
  const [history, setHistory] = useState<string[]>(() => {
    const saved = localStorage.getItem('generated_code')
    return saved ? [saved] : ['']
  })
  const [historyIndex, setHistoryIndex] = useState(() => {
    const saved = localStorage.getItem('generated_code')
    return saved ? 0 : 0
  })

  const generatedCode = history[historyIndex] || ''

  const setGeneratedCode = (newCode: string) => {
    const newHistory = history.slice(0, historyIndex + 1)
    newHistory.push(newCode)
    setHistory(newHistory)
    setHistoryIndex(newHistory.length - 1)
  }

  const handleUndo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1)
    }
  }

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1)
    }
  }
  
  const [showQRCode, setShowQRCode] = useState(false)
  const [qrCodeUrl, setQrCodeUrl] = useState('')
  const [showShareModal, setShowShareModal] = useState(false)
  const [shareLoading, setShareLoading] = useState(false)
  const [shareUrl, setShareUrl] = useState('')


  const [viewMode, setViewMode] = useState<'mobile' | 'desktop'>('mobile')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Save to local storage
  useEffect(() => {
    localStorage.setItem('chat_messages', JSON.stringify(messages))
    if (generatedCode) {
      localStorage.setItem('generated_code', generatedCode)
    }
  }, [messages, generatedCode])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 128)}px`
    }
  }, [input])

  // 预设模板
  const templates = [
    { label: '房贷计算器', prompt: '做一个房贷计算器，输入贷款金额、年限和利率，算出月供和总利息。' },
    { label: '报价单', prompt: '做一个简单的产品报价单表格，包含品名、单价、数量，自动计算总价，底部有联系方式。' },
    { label: '活动报名', prompt: '做一个活动报名表单，收集姓名、电话、公司职位，界面要喜庆一点。' },
    { label: 'ROI 计算器', prompt: '做一个投资回报率(ROI)计算器，输入投入成本和预期收益，计算回报率。' },
  ]

  const handleSend = async (textOverride?: string) => {
    const userMessage = typeof textOverride === 'string' ? textOverride : input
    if (!userMessage.trim() || loading) return
    
    if (typeof textOverride !== 'string') {
      setInput('')
    }
    setLoading(true)
    
    // Add user message
    setMessages(prev => [...prev, { role: 'user', content: userMessage }])
    
    try {
      // Call AI
      // Pass current code for context if available
      const code = await generatePageCode(userMessage, generatedCode)
      setGeneratedCode(code)
      setMessages(prev => [...prev, { role: 'assistant', content: '页面已生成！你可以在右侧预览。如果需要修改，请继续告诉我。' }])
    } catch (error) {
      console.error(error)
      setMessages(prev => [...prev, { role: 'assistant', content: '抱歉，生成代码时出错了，请稍后再试。' }])
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = () => {
    if (!generatedCode) return
    const blob = new Blob([generatedCode], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'sales-page.html'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleCopyCode = () => {
    if (!generatedCode) return
    navigator.clipboard.writeText(generatedCode)
    alert('代码已复制到剪贴板！')
  }

  const handleClear = () => {
    if (confirm('确定要清空所有对话和代码吗？')) {
      setMessages([{ role: 'assistant', content: '你好！我是你的专属前端搭建助手。请告诉我你想做什么？例如：“帮我做一个房贷计算器”。' }])
      setGeneratedCode('')
      setHistory([''])
      setHistoryIndex(0)
      localStorage.removeItem('chat_messages')
      localStorage.removeItem('generated_code')
    }
  }

  const generateShareLink = async () => {
    if (!generatedCode) return null
    setShareLoading(true)
    try {
      // Use LZString to compress code into URL hash/query
      // This allows serverless sharing without database
      const compressed = LZString.compressToEncodedURIComponent(generatedCode)
      const url = `${window.location.origin}/?mode=preview&code=${compressed}`
      setShareUrl(url)
      return url
    } catch (e) {
      console.error(e)
      alert('生成链接失败')
    } finally {
      setShareLoading(false)
    }
    return null
  }

  const handleCopyShareUrl = () => {
    if (!shareUrl) return
    navigator.clipboard.writeText(shareUrl)
    alert('链接已复制！')
  }

  const handleShowQRCode = async () => {
    if (!generatedCode) return
    await generateShareLink()
    setShowShareModal(true)
  }

  return (
    <div className="flex h-screen bg-gray-100 overflow-hidden font-sans relative">
      {/* Share Modal */}
      {showShareModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl p-0 shadow-2xl max-w-md w-full animate-in fade-in zoom-in duration-200 overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <Share2 className="w-5 h-5 text-blue-600" />
                分享与预览
              </h3>
              <button 
                onClick={() => setShowShareModal(false)}
                className="p-1 hover:bg-gray-200 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              {/* Option 1: File Export */}
              <div className="flex items-start gap-4 p-4 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50 transition-all cursor-pointer group" onClick={handleDownload}>
                <div className="p-3 bg-blue-100 text-blue-600 rounded-lg group-hover:bg-blue-200">
                  <FileCode className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-gray-800 mb-1">下载 HTML 文件</h4>
                  <p className="text-sm text-gray-500 mb-2">最稳妥的方式。下载后可直接发送给客户或同事，无需联网即可打开。</p>
                  <button className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-md hover:bg-blue-700 transition-colors">
                    点击下载
                  </button>
                </div>
              </div>

              {/* Option 2: LAN Link & QR */}
              <div className="p-4 rounded-xl border border-gray-100 bg-gray-50">
                <div className="flex items-center gap-2 mb-3">
                  <LinkIcon className="w-5 h-5 text-purple-600" />
                  <h4 className="font-bold text-gray-800">局域网实时预览</h4>
                </div>
                
                {shareLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <div className="flex gap-4">
                      {/* QR Code */}
                      <div className="bg-white p-2 rounded-lg border border-gray-200 shadow-sm shrink-0">
                        {shareUrl && <QRCodeSVG value={shareUrl} size={100} level="M" />}
                      </div>
                      
                      {/* Link Info */}
                      <div className="flex-1 space-y-2">
                         <div className="text-xs text-orange-600 bg-orange-50 px-2 py-1 rounded border border-orange-100">
                           ⚠️ 手机/电脑需连接同一 WiFi
                         </div>
                         <div className="flex items-center gap-2">
                           <input 
                             type="text" 
                             readOnly 
                             value={shareUrl} 
                             className="flex-1 text-xs bg-white border border-gray-200 rounded px-2 py-1.5 text-gray-600 select-all"
                           />
                           <button 
                             onClick={handleCopyShareUrl}
                             className="p-1.5 bg-white border border-gray-200 rounded hover:bg-gray-50 text-gray-600"
                             title="复制链接"
                           >
                             <Copy className="w-3 h-3" />
                           </button>
                         </div>
                         <p className="text-xs text-gray-400">
                           链接仅在当前软件运行时有效
                         </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Left: Chat Interface */}
      <div className="w-1/3 min-w-[350px] bg-white border-r border-gray-200 flex flex-col shadow-lg z-10">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-white">
          <h1 className="font-bold text-gray-800 flex items-center gap-2">
             <Code className="w-5 h-5 text-blue-600" />
             AI 前端搭建助手
          </h1>
          <button 
            onClick={handleClear}
            className="p-2 text-gray-400 hover:text-red-500 transition-colors"
            title="清空对话"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
        
        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
          {/* Welcome & Templates */}
          {messages.length === 1 && (
            <div className="grid grid-cols-2 gap-2 mb-4">
              {templates.map((t, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(t.prompt)}
                  className="p-3 bg-white border border-blue-100 rounded-xl text-left hover:border-blue-300 hover:shadow-sm transition-all group"
                >
                  <div className="font-medium text-blue-600 text-sm mb-1 group-hover:text-blue-700">{t.label}</div>
                  <div className="text-xs text-gray-400 line-clamp-1">{t.prompt}</div>
                </button>
              ))}
            </div>
          )}

          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div 
                className={`max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed ${
                  msg.role === 'user' 
                    ? 'bg-blue-600 text-white rounded-br-none' 
                    : 'bg-white border border-gray-200 text-gray-800 rounded-bl-none shadow-sm markdown-body'
                }`}
              >
                {msg.role === 'user' ? (
                  <div className="whitespace-pre-wrap">{msg.content}</div>
                ) : (
                  <ReactMarkdown 
                    components={{
                      p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />,
                      ul: ({node, ...props}) => <ul className="list-disc list-inside mb-2" {...props} />,
                      ol: ({node, ...props}) => <ol className="list-decimal list-inside mb-2" {...props} />,
                      li: ({node, ...props}) => <li className="ml-1" {...props} />,
                      code: ({node, ...props}) => <code className="bg-gray-100 px-1 py-0.5 rounded text-xs font-mono text-red-500" {...props} />,
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-gray-100 bg-white">
          <div className="relative flex items-center">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  handleSend()
                }
              }}
              placeholder="描述你的需求，例如：做一个报价单..."
              className="w-full pl-4 pr-12 py-3 bg-gray-100 rounded-xl border-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all outline-none text-sm resize-none max-h-32 min-h-[44px]"
              rows={1}
              style={{ height: 'auto' }}
            />
            <button 
              onClick={() => handleSend()}
              className="absolute right-2 bottom-2 p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={!input.trim() || loading}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Preview Interface */}
      <div className="flex-1 flex flex-col bg-gray-100 relative">
        {/* Toolbar */}
        <div className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 shadow-sm z-10">
          <div className="flex items-center gap-4 bg-gray-100 p-1 rounded-lg">
            <button 
              onClick={() => setViewMode('mobile')}
              className={`p-2 rounded-md transition-all ${viewMode === 'mobile' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
              title="手机预览"
            >
              <Smartphone className="w-4 h-4" />
            </button>
            <button 
              onClick={() => setViewMode('desktop')}
              className={`p-2 rounded-md transition-all ${viewMode === 'desktop' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
              title="电脑预览"
            >
              <Monitor className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            {/* Undo/Redo Controls */}
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg mr-2">
              <button 
                onClick={handleUndo}
                disabled={historyIndex <= 0}
                className="p-2 rounded-md transition-all text-gray-500 hover:text-gray-900 hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed"
                title="撤销 (Undo)"
              >
                <Undo className="w-4 h-4" />
              </button>
              <button 
                onClick={handleRedo}
                disabled={historyIndex >= history.length - 1}
                className="p-2 rounded-md transition-all text-gray-500 hover:text-gray-900 hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed"
                title="重做 (Redo)"
              >
                <Redo className="w-4 h-4" />
              </button>
            </div>

            <button 
              onClick={handleShowQRCode}
              disabled={!generatedCode}
              className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="手机扫码预览"
            >
              <QrCode className="w-4 h-4" />
              <span className="hidden sm:inline">手机看</span>
            </button>
            <button 
              onClick={handleCopyCode}
              disabled={!generatedCode}
              className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="复制代码"
            >
              <Copy className="w-4 h-4" />
              <span className="hidden sm:inline">复制</span>
            </button>
            <button 
              onClick={handleDownload}
              disabled={!generatedCode}
              className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4" />
              导出代码
            </button>
          </div>
        </div>

        {/* Preview Canvas */}
        <div className="flex-1 overflow-hidden relative flex items-center justify-center p-8">
          {/* Background Grid Pattern */}
          <div className="absolute inset-0 opacity-[0.03]" 
            style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '20px 20px' }}
          />
          
          <div 
            className={`transition-all duration-500 ease-in-out bg-white shadow-2xl overflow-hidden flex flex-col ${
              viewMode === 'mobile' 
                ? 'w-[375px] h-[667px] rounded-[3rem] border-8 border-gray-900 ring-1 ring-gray-900/5' 
                : 'w-full h-full rounded-lg border border-gray-200'
            }`}
          >
            {/* Mock Header for Mobile */}
            {viewMode === 'mobile' && (
              <div className="h-6 bg-gray-900 w-full flex justify-center items-center">
                 <div className="w-20 h-4 bg-black rounded-b-xl"></div>
              </div>
            )}
            
            {/* Content Area (Iframe) */}
            <div className="flex-1 bg-white relative group cursor-default">
              {generatedCode ? (
                <iframe 
                  srcDoc={generatedCode}
                  className="w-full h-full border-none"
                  title="Preview"
                  sandbox="allow-scripts allow-modals allow-forms allow-popups"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400">
                  <div className="p-4 bg-gray-50 rounded-full mb-4 group-hover:scale-110 transition-transform">
                    {loading ? (
                      <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                    ) : (
                      <Code className="w-8 h-8 text-gray-300" />
                    )}
                  </div>
                  <p className="text-sm">
                    {loading ? 'AI 正在思考并编写代码...' : '生成的页面将在这里显示'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
