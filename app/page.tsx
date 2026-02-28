'use client'

import React, { useState, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import {
  RiDashboardLine, RiBriefcaseLine, RiUserSearchLine, RiCalendarLine,
  RiMoneyDollarCircleLine, RiMailLine, RiAddLine, RiSearchLine,
  RiArrowLeftLine, RiCheckLine, RiCloseLine, RiAlertLine, RiStarLine,
  RiMapPinLine, RiTimeLine, RiUserLine, RiMenuLine, RiLoader4Line,
  RiSendPlaneLine, RiFileTextLine, RiTeamLine, RiFilterLine,
  RiEyeLine, RiTrophyLine, RiThumbUpLine, RiThumbDownLine,
  RiFlag2Line, RiQuestionLine, RiArrowUpLine, RiBarChartLine
} from 'react-icons/ri'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

// ── Agent IDs ──
const AGENT_IDS = {
  sourcing: '69a20dc5a88179f302efa09a',
  matching: '69a20dc5da0231e7be200e1e',
  evaluation: '69a20dc502d3f91219b9b3e6',
  scheduler: '69a20df5af40701c5b151fe0',
  analysis: '69a20e0802d3f91219b9b3e9',
  compensation: '69a20dc7a88179f302efa09c',
  communication: '69a20df6da0231e7be200e21',
}

// ── Types ──
interface Candidate {
  id: string
  name: string
  current_title: string
  current_company: string
  location: string
  years_experience: number
  key_skills: string[]
  profile_summary: string
  relevance_score: number
  job_seeker_status: string
  stage: string
  match_score?: number
  skills_score?: number
  experience_score?: number
  education_score?: number
  cultural_fit_score?: number
  strengths?: string[]
  gaps?: string[]
  justification?: string
  screening_questions?: any[]
  screening_responses?: Record<string, string>
  evaluation?: any
  interview_analysis?: any
  compensation?: any
  email?: string
  reqId?: string
}

interface Requisition {
  id: string
  title: string
  department: string
  location: string
  status: string
  description: string
  candidates: Candidate[]
  created_at: string
}

interface CommLog {
  id: string
  candidate_name: string
  type: string
  subject: string
  body: string
  status: string
  sent_at: string
  email: string
}

// ── Helpers ──
const genId = () => Math.random().toString(36).substring(2, 10)

const STAGES = ['sourced', 'matched', 'screened', 'interviewing', 'offer', 'hired'] as const

const stageBadge: Record<string, string> = {
  sourced: 'bg-blue-100 text-blue-800',
  matched: 'bg-purple-100 text-purple-800',
  screened: 'bg-amber-100 text-amber-800',
  interviewing: 'bg-cyan-100 text-cyan-800',
  offer: 'bg-green-100 text-green-800',
  hired: 'bg-emerald-100 text-emerald-800',
}

const scoreColor = (s: number) => {
  if (s >= 80) return 'text-green-600'
  if (s >= 60) return 'text-amber-600'
  return 'text-red-600'
}

const chartColors = [
  'hsl(12,76%,61%)', 'hsl(173,58%,39%)', 'hsl(197,37%,24%)',
  'hsl(43,74%,66%)', 'hsl(27,87%,67%)', 'hsl(222,47%,30%)',
]

function parseAgentResult(result: any) {
  if (!result) return null
  let raw = result?.response?.result
  if (!raw) raw = result?.response
  if (!raw) return null
  if (typeof raw === 'string') {
    try { return parseLLMJson(raw) } catch { return null }
  }
  return raw
}

// ── Default Data ──
const defaultReqs: Requisition[] = [
  {
    id: 'req-1', title: 'Senior Frontend Engineer', department: 'Engineering',
    location: 'San Francisco, CA', status: 'Open', candidates: [],
    created_at: '2026-02-20',
    description: 'We are looking for a Senior Frontend Engineer with 5+ years experience in React, TypeScript, and Next.js. The ideal candidate has experience building complex web applications, strong understanding of web performance optimization, and experience with design systems. Must have excellent communication skills and ability to mentor junior developers.',
  },
  {
    id: 'req-2', title: 'Product Manager', department: 'Product',
    location: 'New York, NY', status: 'Open', candidates: [],
    created_at: '2026-02-18',
    description: 'Seeking an experienced Product Manager to lead our core platform product. Requires 4+ years in product management, experience with agile methodologies, data-driven decision making, and cross-functional team leadership. B2B SaaS experience preferred.',
  },
  {
    id: 'req-3', title: 'Data Scientist', department: 'Data & Analytics',
    location: 'Remote', status: 'Open', candidates: [],
    created_at: '2026-02-15',
    description: 'Looking for a Data Scientist with expertise in machine learning, statistical modeling, and Python. Experience with NLP, recommendation systems, and large-scale data processing required. PhD or Masters in a quantitative field preferred.',
  },
]

// ══════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════
export default function Page() {
  const [activeScreen, setActiveScreen] = useState('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [requisitions, setRequisitions] = useState<Requisition[]>(defaultReqs)
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null)
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null)
  const [checkedIds, setCheckedIds] = useState<string[]>([])
  const [commLogs, setCommLogs] = useState<CommLog[]>([])
  const [searchFilter, setSearchFilter] = useState('')
  const [loadingAgent, setLoadingAgent] = useState<string | null>(null)
  const [agentStatus, setAgentStatus] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [schedForm, setSchedForm] = useState({ candidateEmail: '', interviewerEmails: '', startDate: '', endDate: '', duration: '60' })
  const [schedResults, setSchedResults] = useState<any>(null)
  const [analysisForm, setAnalysisForm] = useState({ candidateName: '', roleTitle: '', transcript: '' })
  const [analysisResult, setAnalysisResult] = useState<any>(null)
  const [analysisCandidate, setAnalysisCandidate] = useState<string | null>(null)
  const [offerForm, setOfferForm] = useState({ roleTitle: '', location: '', experience: '', minSalary: '', maxSalary: '', expectedSalary: '' })
  const [offerResult, setOfferResult] = useState<any>(null)
  const [offerCandidateId, setOfferCandidateId] = useState<string | null>(null)
  const [commForm, setCommForm] = useState({ candidateName: '', candidateEmail: '', commType: 'Status Update', roleTitle: '', notes: '' })
  const [commResult, setCommResult] = useState<any>(null)
  const [interviewTab, setInterviewTab] = useState('schedule')

  const selectedReq = useMemo(() => requisitions.find(r => r.id === selectedReqId) || null, [requisitions, selectedReqId])
  const allCandidates = useMemo(() => {
    const all: Candidate[] = []
    requisitions.forEach(r => r.candidates.forEach(c => { if (!all.find(x => x.id === c.id)) all.push({ ...c, reqId: r.id }) }))
    return all
  }, [requisitions])
  const selectedCandidate = useMemo(() => allCandidates.find(c => c.id === selectedCandidateId) || null, [allCandidates, selectedCandidateId])
  const getReqForCandidate = useCallback((cId: string) => requisitions.find(r => r.candidates.some(c => c.id === cId)), [requisitions])

  const updateCandidate = useCallback((candidateId: string, updates: Partial<Candidate>) => {
    setRequisitions(prev => prev.map(r => ({ ...r, candidates: r.candidates.map(c => c.id === candidateId ? { ...c, ...updates } : c) })))
  }, [])

  const flashSuccess = useCallback((msg: string) => { setSuccessMsg(msg); setErrorMsg(null); setTimeout(() => setSuccessMsg(null), 5000) }, [])
  const flashError = useCallback((msg: string) => { setErrorMsg(msg); setSuccessMsg(null) }, [])

  // ── Agent Handlers ──
  const handleSourceCandidates = useCallback(async () => {
    if (!selectedReq) return
    setLoadingAgent('sourcing'); setAgentStatus('Searching job boards and professional networks...'); setErrorMsg(null)
    try {
      const msg = `Find candidates for this role:\n\nJob Title: ${selectedReq.title}\nDepartment: ${selectedReq.department}\nLocation: ${selectedReq.location}\n\nJob Description:\n${selectedReq.description}`
      const result = await callAIAgent(msg, AGENT_IDS.sourcing)
      const parsed = parseAgentResult(result)
      if (parsed && result.success) {
        const cands = Array.isArray(parsed.candidates) ? parsed.candidates : []
        const newCandidates: Candidate[] = cands.map((c: any) => ({
          id: genId(), name: c.name || 'Unknown', current_title: c.current_title || '', current_company: c.current_company || '',
          location: c.location || '', years_experience: c.years_experience || 0, key_skills: Array.isArray(c.key_skills) ? c.key_skills : [],
          profile_summary: c.profile_summary || '', relevance_score: c.relevance_score || 0, job_seeker_status: c.job_seeker_status || 'Unknown',
          stage: 'sourced', reqId: selectedReq.id,
        }))
        setRequisitions(prev => prev.map(r => r.id === selectedReq.id ? { ...r, candidates: [...r.candidates, ...newCandidates] } : r))
        flashSuccess(`Found ${newCandidates.length} candidates for ${selectedReq.title}`)
      } else { flashError(result.error || 'Failed to source candidates. Please try again.') }
    } catch (e: any) { flashError(e.message || 'Network error while sourcing candidates.') }
    finally { setLoadingAgent(null); setAgentStatus('') }
  }, [selectedReq, flashSuccess, flashError])

  const handleMatchRank = useCallback(async () => {
    if (!selectedReq || checkedIds.length === 0) return
    setLoadingAgent('matching'); setAgentStatus('Analyzing and ranking candidates against job requirements...'); setErrorMsg(null)
    try {
      const selected = selectedReq.candidates.filter(c => checkedIds.includes(c.id))
      const profiles = selected.map(c => ({ name: c.name, current_title: c.current_title, current_company: c.current_company, location: c.location, years_experience: c.years_experience, key_skills: c.key_skills, profile_summary: c.profile_summary }))
      const msg = `Job Description:\n${selectedReq.description}\n\nCandidates to rank:\n${JSON.stringify(profiles, null, 2)}`
      const result = await callAIAgent(msg, AGENT_IDS.matching)
      const parsed = parseAgentResult(result)
      if (parsed && result.success) {
        const ranked = Array.isArray(parsed.ranked_candidates) ? parsed.ranked_candidates : []
        ranked.forEach((r: any) => {
          const cand = selected.find(c => c.name.toLowerCase() === (r.name || '').toLowerCase())
          if (cand) updateCandidate(cand.id, { stage: 'matched', match_score: r.overall_score || 0, skills_score: r.skills_score || 0, experience_score: r.experience_score || 0, education_score: r.education_score || 0, cultural_fit_score: r.cultural_fit_score || 0, strengths: Array.isArray(r.strengths) ? r.strengths : [], gaps: Array.isArray(r.gaps) ? r.gaps : [], justification: r.justification || '' })
        })
        setCheckedIds([]); flashSuccess(`Ranked ${ranked.length} candidates successfully`)
      } else { flashError(result.error || 'Failed to rank candidates.') }
    } catch (e: any) { flashError(e.message || 'Network error during matching.') }
    finally { setLoadingAgent(null); setAgentStatus('') }
  }, [selectedReq, checkedIds, updateCandidate, flashSuccess, flashError])

  const handleGenerateQuestions = useCallback(async () => {
    if (!selectedCandidate) return
    const req = getReqForCandidate(selectedCandidate.id); if (!req) return
    setLoadingAgent('evaluation-questions'); setAgentStatus('Generating screening questions...'); setErrorMsg(null)
    try {
      const msg = `Generate screening questions for:\nRole: ${req.title}\nJob Description: ${req.description}\nCandidate: ${selectedCandidate.name}, ${selectedCandidate.current_title} at ${selectedCandidate.current_company}\nYears of experience: ${selectedCandidate.years_experience}\nKey skills: ${(selectedCandidate.key_skills || []).join(', ')}`
      const result = await callAIAgent(msg, AGENT_IDS.evaluation)
      const parsed = parseAgentResult(result)
      if (parsed && result.success) {
        const questions = Array.isArray(parsed.questions) ? parsed.questions : []
        updateCandidate(selectedCandidate.id, { screening_questions: questions, screening_responses: {} })
        flashSuccess(`Generated ${questions.length} screening questions`)
      } else { flashError(result.error || 'Failed to generate questions.') }
    } catch (e: any) { flashError(e.message || 'Network error.') }
    finally { setLoadingAgent(null); setAgentStatus('') }
  }, [selectedCandidate, getReqForCandidate, updateCandidate, flashSuccess, flashError])

  const handleEvaluateResponses = useCallback(async () => {
    if (!selectedCandidate || !selectedCandidate.screening_questions) return
    const req = getReqForCandidate(selectedCandidate.id); if (!req) return
    setLoadingAgent('evaluation-evaluate'); setAgentStatus('Evaluating candidate responses...'); setErrorMsg(null)
    try {
      const qAndA = (selectedCandidate.screening_questions || []).map((q: any, i: number) => ({ question: q.question, category: q.category, response: selectedCandidate.screening_responses?.[`q${i}`] || '(No response provided)' }))
      const msg = `Evaluate candidate screening responses:\nRole: ${req.title}\nCandidate: ${selectedCandidate.name}\n\nQuestions and Responses:\n${JSON.stringify(qAndA, null, 2)}`
      const result = await callAIAgent(msg, AGENT_IDS.evaluation)
      const parsed = parseAgentResult(result)
      if (parsed && result.success) {
        const evaluation = parsed.evaluation || parsed
        updateCandidate(selectedCandidate.id, { evaluation, stage: 'screened' })
        flashSuccess('Screening evaluation complete')
      } else { flashError(result.error || 'Failed to evaluate responses.') }
    } catch (e: any) { flashError(e.message || 'Network error.') }
    finally { setLoadingAgent(null); setAgentStatus('') }
  }, [selectedCandidate, getReqForCandidate, updateCandidate, flashSuccess, flashError])

  const handleScheduleInterviews = useCallback(async () => {
    const screenedCands = allCandidates.filter(c => checkedIds.includes(c.id))
    if (screenedCands.length === 0) return
    setLoadingAgent('scheduler'); setAgentStatus('Checking calendar availability and scheduling interviews...'); setErrorMsg(null)
    try {
      const names = screenedCands.map(c => c.name).join(', ')
      const msg = `Schedule interviews for the following candidates:\nCandidates: ${names}\nCandidate email: ${schedForm.candidateEmail}\nInterviewer emails: ${schedForm.interviewerEmails}\nDate range: ${schedForm.startDate} to ${schedForm.endDate}\nDuration: ${schedForm.duration} minutes\nRole: ${getReqForCandidate(screenedCands[0].id)?.title || 'Open Role'}`
      const result = await callAIAgent(msg, AGENT_IDS.scheduler)
      const parsed = parseAgentResult(result)
      if (parsed && result.success) {
        setSchedResults(parsed); screenedCands.forEach(c => updateCandidate(c.id, { stage: 'interviewing' }))
        setCheckedIds([]); flashSuccess('Interviews scheduled successfully')
      } else { flashError(result.error || 'Failed to schedule interviews.') }
    } catch (e: any) { flashError(e.message || 'Network error.') }
    finally { setLoadingAgent(null); setAgentStatus('') }
  }, [allCandidates, checkedIds, schedForm, getReqForCandidate, updateCandidate, flashSuccess, flashError])

  const handleAnalyzeInterview = useCallback(async () => {
    if (!analysisForm.transcript.trim()) return
    setLoadingAgent('analysis'); setAgentStatus('Analyzing interview transcript...'); setErrorMsg(null)
    try {
      const msg = `Analyze this interview transcript:\nCandidate: ${analysisForm.candidateName}\nRole: ${analysisForm.roleTitle}\n\nTranscript/Notes:\n${analysisForm.transcript}`
      const result = await callAIAgent(msg, AGENT_IDS.analysis)
      const parsed = parseAgentResult(result)
      if (parsed && result.success) {
        setAnalysisResult(parsed)
        if (analysisCandidate) updateCandidate(analysisCandidate, { interview_analysis: parsed })
        flashSuccess('Interview analysis complete')
      } else { flashError(result.error || 'Failed to analyze interview.') }
    } catch (e: any) { flashError(e.message || 'Network error.') }
    finally { setLoadingAgent(null); setAgentStatus('') }
  }, [analysisForm, analysisCandidate, updateCandidate, flashSuccess, flashError])

  const handlePrepareOffer = useCallback(async () => {
    setLoadingAgent('compensation'); setAgentStatus('Researching market rates and preparing offer...'); setErrorMsg(null)
    try {
      const cand = offerCandidateId ? allCandidates.find(c => c.id === offerCandidateId) : null
      const msg = `Prepare compensation package:\nRole: ${offerForm.roleTitle}\nLocation: ${offerForm.location}\nExperience Level: ${offerForm.experience}\nBudget range: $${offerForm.minSalary} - $${offerForm.maxSalary}\nCandidate expectation: $${offerForm.expectedSalary}${cand ? `\nCandidate: ${cand.name}` : ''}`
      const result = await callAIAgent(msg, AGENT_IDS.compensation)
      const parsed = parseAgentResult(result)
      if (parsed && result.success) {
        setOfferResult(parsed)
        if (offerCandidateId) updateCandidate(offerCandidateId, { compensation: parsed, stage: 'offer' })
        flashSuccess('Compensation offer prepared')
      } else { flashError(result.error || 'Failed to prepare offer.') }
    } catch (e: any) { flashError(e.message || 'Network error.') }
    finally { setLoadingAgent(null); setAgentStatus('') }
  }, [offerForm, offerCandidateId, allCandidates, updateCandidate, flashSuccess, flashError])

  const handleSendCommunication = useCallback(async (overrides?: { name?: string; email?: string; type?: string; role?: string; notes?: string }) => {
    setLoadingAgent('communication'); setAgentStatus('Drafting and sending communication...'); setErrorMsg(null)
    try {
      const name = overrides?.name || commForm.candidateName
      const email = overrides?.email || commForm.candidateEmail
      const type = overrides?.type || commForm.commType
      const role = overrides?.role || commForm.roleTitle
      const notes = overrides?.notes || commForm.notes
      const msg = `Send ${type} email:\nCandidate name: ${name}\nCandidate email: ${email}\nRole: ${role}\nCommunication type: ${type}\nCustom notes: ${notes}`
      const result = await callAIAgent(msg, AGENT_IDS.communication)
      const parsed = parseAgentResult(result)
      if (parsed && result.success) {
        setCommResult(parsed)
        setCommLogs(prev => [...prev, { id: genId(), candidate_name: parsed.recipient_name || name, type: parsed.communication_type || type, subject: parsed.subject || `${type} - ${role}`, body: parsed.email_body || '', status: parsed.status || 'sent', sent_at: new Date().toISOString(), email: parsed.recipient_email || email }])
        flashSuccess(`${type} email sent to ${name}`)
      } else { flashError(result.error || 'Failed to send communication.') }
    } catch (e: any) { flashError(e.message || 'Network error.') }
    finally { setLoadingAgent(null); setAgentStatus('') }
  }, [commForm, flashSuccess, flashError])

  const handleNewRequisition = useCallback(() => {
    const newReq: Requisition = { id: genId(), title: 'New Role', department: 'General', location: 'Remote', status: 'Draft', description: '', candidates: [], created_at: new Date().toISOString().split('T')[0] }
    setRequisitions(prev => [...prev, newReq]); setSelectedReqId(newReq.id); setActiveScreen('requisitions')
  }, [])

  const toggleCheck = useCallback((id: string) => { setCheckedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]) }, [])

  const updateScreeningResponse = useCallback((qIndex: number, val: string) => {
    if (!selectedCandidate) return
    const responses = { ...(selectedCandidate.screening_responses || {}), [`q${qIndex}`]: val }
    updateCandidate(selectedCandidate.id, { screening_responses: responses })
  }, [selectedCandidate, updateCandidate])

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: RiDashboardLine },
    { id: 'requisitions', label: 'Requisitions', icon: RiBriefcaseLine },
    { id: 'candidates', label: 'Candidates', icon: RiUserSearchLine },
    { id: 'interviews', label: 'Interviews', icon: RiCalendarLine },
    { id: 'offers', label: 'Offers', icon: RiMoneyDollarCircleLine },
    { id: 'communications', label: 'Communications', icon: RiMailLine },
  ]

  // ── Status Banner ──
  const StatusBanner = () => (
    <>
      {loadingAgent && (
        <div className="flex items-center gap-3 p-3 mb-4 rounded-xl bg-blue-50 border border-blue-200">
          <RiLoader4Line className="animate-spin text-blue-600 text-xl" />
          <span className="text-sm font-medium text-blue-800">{agentStatus}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-3 p-3 mb-4 rounded-xl bg-red-50 border border-red-200">
          <RiAlertLine className="text-red-600 text-xl" />
          <span className="text-sm text-red-800">{errorMsg}</span>
          <Button variant="ghost" size="sm" onClick={() => setErrorMsg(null)} className="ml-auto"><RiCloseLine /></Button>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-3 p-3 mb-4 rounded-xl bg-green-50 border border-green-200">
          <RiCheckLine className="text-green-600 text-xl" />
          <span className="text-sm text-green-800">{successMsg}</span>
        </div>
      )}
    </>
  )

  const AgentSkeleton = ({ lines = 3 }: { lines?: number }) => (
    <div className="space-y-3 p-4">
      {Array.from({ length: lines }).map((_, i) => (<Skeleton key={i} className="h-4 w-full" />))}
      <Skeleton className="h-4 w-3/4" />
    </div>
  )

  const CompetencyBar = ({ label, score, color }: { label: string; score: number; color: string }) => (
    <div className="flex items-center gap-3 mb-2">
      <span className="text-sm font-medium w-36 text-muted-foreground">{label}</span>
      <div className="flex-1 h-5 bg-muted rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(score, 100)}%`, backgroundColor: color }} />
      </div>
      <span className={`text-sm font-semibold w-10 text-right ${scoreColor(score)}`}>{score}</span>
    </div>
  )

  // ══════════════════════════════════════════
  // DASHBOARD
  // ══════════════════════════════════════════
  const DashboardScreen = () => {
    const openRoles = requisitions.filter(r => r.status === 'Open' || r.status === 'Draft').length
    const interviewingCount = allCandidates.filter(c => c.stage === 'interviewing').length
    const offerCount = allCandidates.filter(c => c.stage === 'offer').length
    const metrics = [
      { label: 'Open Roles', value: openRoles, icon: RiBriefcaseLine, trend: '+2 this month' },
      { label: 'Active Candidates', value: allCandidates.length, icon: RiUserSearchLine, trend: 'Across all roles' },
      { label: 'Interviewing', value: interviewingCount, icon: RiCalendarLine, trend: 'This week' },
      { label: 'Offers Pending', value: offerCount, icon: RiMoneyDollarCircleLine, trend: 'Awaiting response' },
    ]
    return (
      <div>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Pipeline Dashboard</h1>
            <p className="text-sm text-muted-foreground mt-1">Overview of all recruitment activity</p>
          </div>
          <Button onClick={handleNewRequisition} className="gap-2"><RiAddLine className="text-lg" /> New Requisition</Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {metrics.map(m => (
            <Card key={m.label} className="glass-card rounded-xl shadow-md">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <m.icon className="text-2xl text-muted-foreground" />
                  <span className="text-3xl font-semibold">{m.value}</span>
                </div>
                <p className="text-sm font-medium">{m.label}</p>
                <p className="text-xs text-muted-foreground mt-1">{m.trend}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="flex items-center gap-3 mb-4">
          <div className="relative flex-1 max-w-sm">
            <RiSearchLine className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search candidates..." value={searchFilter} onChange={e => setSearchFilter(e.target.value)} className="pl-9 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {STAGES.map(stage => {
            const cands = allCandidates.filter(c => c.stage === stage && (!searchFilter || c.name.toLowerCase().includes(searchFilter.toLowerCase())))
            return (
              <div key={stage}>
                <div className="flex items-center justify-between mb-2">
                  <Badge variant="secondary" className={`${stageBadge[stage]} text-xs font-medium capitalize`}>{stage}</Badge>
                  <span className="text-xs text-muted-foreground font-medium">{cands.length}</span>
                </div>
                <div className="space-y-2 min-h-[100px]">
                  {cands.length === 0 && <div className="text-xs text-muted-foreground p-3 text-center border border-dashed rounded-xl">No candidates</div>}
                  {cands.map(c => {
                    const req = getReqForCandidate(c.id)
                    return (
                      <Card key={c.id} className="glass-card rounded-xl shadow-sm cursor-pointer hover:shadow-md transition-shadow"
                        onClick={() => { setSelectedCandidateId(c.id); setActiveScreen('candidates') }}>
                        <CardContent className="p-3">
                          <p className="text-sm font-medium truncate">{c.name}</p>
                          <p className="text-xs text-muted-foreground truncate">{req?.title || ''}</p>
                          {(c.match_score || c.relevance_score) ? (
                            <div className="flex items-center gap-1 mt-1">
                              <RiStarLine className="text-amber-500 text-xs" />
                              <span className={`text-xs font-semibold ${scoreColor(c.match_score || c.relevance_score)}`}>{c.match_score || c.relevance_score}</span>
                            </div>
                          ) : null}
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // ══════════════════════════════════════════
  // REQUISITIONS
  // ══════════════════════════════════════════
  const RequisitionsScreen = () => {
    if (!selectedReq) {
      return (
        <div>
          <div className="flex items-center justify-between mb-6">
            <div><h1 className="text-2xl font-semibold tracking-tight">Job Requisitions</h1><p className="text-sm text-muted-foreground mt-1">Manage open roles and hiring pipelines</p></div>
            <Button onClick={handleNewRequisition} className="gap-2"><RiAddLine className="text-lg" /> New Requisition</Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {requisitions.map(r => (
              <Card key={r.id} className="glass-card rounded-xl shadow-md cursor-pointer hover:shadow-lg transition-shadow" onClick={() => setSelectedReqId(r.id)}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between"><CardTitle className="text-base">{r.title}</CardTitle><Badge variant={r.status === 'Open' ? 'default' : 'secondary'} className="text-xs">{r.status}</Badge></div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground"><span className="flex items-center gap-1"><RiTeamLine />{r.department}</span><span className="flex items-center gap-1"><RiMapPinLine />{r.location}</span></div>
                  <div className="flex items-center gap-2 mt-3"><RiUserLine className="text-muted-foreground" /><span className="text-sm">{r.candidates.length} candidates</span></div>
                  <p className="text-xs text-muted-foreground mt-2">Created {r.created_at}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )
    }
    const sourced = selectedReq.candidates.filter(c => c.stage === 'sourced')
    const matched = selectedReq.candidates.filter(c => c.stage === 'matched')
    const allStages = STAGES.map(s => ({ stage: s, count: selectedReq.candidates.filter(c => c.stage === s).length }))
    return (
      <div>
        <Button variant="ghost" size="sm" className="mb-4 gap-2" onClick={() => setSelectedReqId(null)}><RiArrowLeftLine /> Back to Requisitions</Button>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{selectedReq.title}</h1>
            <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1"><span className="flex items-center gap-1"><RiTeamLine />{selectedReq.department}</span><span className="flex items-center gap-1"><RiMapPinLine />{selectedReq.location}</span><Badge variant="default" className="text-xs">{selectedReq.status}</Badge></div>
          </div>
        </div>
        <StatusBanner />
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-4">
            <Card className="glass-card rounded-xl shadow-md">
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><RiFileTextLine /> Job Description</CardTitle></CardHeader>
              <CardContent>
                <Textarea value={selectedReq.description} onChange={e => setRequisitions(prev => prev.map(r => r.id === selectedReq.id ? { ...r, description: e.target.value } : r))} rows={10} className="rounded-xl text-sm" placeholder="Paste or write the job description here..." />
                <Button className="mt-4 gap-2" onClick={handleSourceCandidates} disabled={!!loadingAgent || !selectedReq.description.trim()}>
                  {loadingAgent === 'sourcing' ? <RiLoader4Line className="animate-spin" /> : <RiUserSearchLine />} Source Candidates
                </Button>
              </CardContent>
            </Card>
            {loadingAgent === 'sourcing' && <AgentSkeleton lines={5} />}
            {sourced.length > 0 && (
              <Card className="glass-card rounded-xl shadow-md">
                <CardHeader><div className="flex items-center justify-between"><CardTitle className="text-base">Sourced Candidates ({sourced.length})</CardTitle>
                  <Button size="sm" className="gap-2" onClick={handleMatchRank} disabled={!!loadingAgent || checkedIds.filter(id => sourced.some(c => c.id === id)).length === 0}>
                    {loadingAgent === 'matching' ? <RiLoader4Line className="animate-spin" /> : <RiBarChartLine />} Match & Rank
                  </Button></div></CardHeader>
                <CardContent>
                  {loadingAgent === 'matching' && <AgentSkeleton lines={4} />}
                  <div className="space-y-2">
                    {sourced.map(c => (
                      <div key={c.id} className="flex items-center gap-3 p-3 rounded-xl border bg-white/50 hover:bg-white/80 transition-colors">
                        <Checkbox checked={checkedIds.includes(c.id)} onCheckedChange={() => toggleCheck(c.id)} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium cursor-pointer hover:underline" onClick={() => { setSelectedCandidateId(c.id); setActiveScreen('candidates') }}>{c.name}</p>
                          <p className="text-xs text-muted-foreground">{c.current_title} at {c.current_company}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">{c.location}</Badge>
                          <span className={`text-sm font-semibold ${scoreColor(c.relevance_score)}`}>{c.relevance_score}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
            {matched.length > 0 && (
              <Card className="glass-card rounded-xl shadow-md">
                <CardHeader><CardTitle className="text-base">Ranked Candidates ({matched.length})</CardTitle></CardHeader>
                <CardContent><div className="space-y-2">
                  {matched.sort((a, b) => (b.match_score || 0) - (a.match_score || 0)).map((c, idx) => (
                    <div key={c.id} className="p-3 rounded-xl border bg-white/50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3"><span className="text-lg font-semibold text-muted-foreground w-6">#{idx + 1}</span>
                          <div><p className="text-sm font-medium cursor-pointer hover:underline" onClick={() => { setSelectedCandidateId(c.id); setActiveScreen('candidates') }}>{c.name}</p><p className="text-xs text-muted-foreground">{c.current_title}</p></div>
                        </div>
                        <span className={`text-xl font-bold ${scoreColor(c.match_score || 0)}`}>{c.match_score}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 mt-2">
                        {[{ l: 'Skills', v: c.skills_score }, { l: 'Experience', v: c.experience_score }, { l: 'Education', v: c.education_score }, { l: 'Culture', v: c.cultural_fit_score }].map(s => (
                          <div key={s.l} className="text-center"><p className="text-xs text-muted-foreground">{s.l}</p><p className={`text-sm font-semibold ${scoreColor(s.v || 0)}`}>{s.v || 0}</p></div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div></CardContent>
              </Card>
            )}
          </div>
          <div className="lg:col-span-2 space-y-4">
            <Card className="glass-card rounded-xl shadow-md">
              <CardHeader><CardTitle className="text-base">Pipeline Summary</CardTitle></CardHeader>
              <CardContent>
                {allStages.map(s => (<div key={s.stage} className="flex items-center justify-between py-2"><Badge variant="secondary" className={`${stageBadge[s.stage]} text-xs capitalize`}>{s.stage}</Badge><span className="text-sm font-semibold">{s.count}</span></div>))}
                <Separator className="my-3" />
                <div className="flex items-center justify-between"><span className="text-sm font-medium">Total</span><span className="text-sm font-bold">{selectedReq.candidates.length}</span></div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  // ══════════════════════════════════════════
  // CANDIDATES
  // ══════════════════════════════════════════
  const CandidateScreen = () => {
    if (selectedCandidate) {
      const req = getReqForCandidate(selectedCandidate.id)
      const questions = Array.isArray(selectedCandidate.screening_questions) ? selectedCandidate.screening_questions : []
      const evaluation = selectedCandidate.evaluation
      const responses = selectedCandidate.screening_responses || {}
      return (
        <div>
          <Button variant="ghost" size="sm" className="mb-4 gap-2" onClick={() => setSelectedCandidateId(null)}><RiArrowLeftLine /> Back to Candidates</Button>
          <StatusBanner />
          <Card className="glass-card rounded-xl shadow-md mb-6">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h1 className="text-2xl font-semibold">{selectedCandidate.name}</h1>
                  <p className="text-muted-foreground mt-1">{selectedCandidate.current_title} at {selectedCandidate.current_company}</p>
                  <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1"><RiMapPinLine />{selectedCandidate.location}</span>
                    <span className="flex items-center gap-1"><RiTimeLine />{selectedCandidate.years_experience} years</span>
                    <span>{selectedCandidate.job_seeker_status}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-3">{(selectedCandidate.key_skills || []).map(s => (<Badge key={s} variant="secondary" className="text-xs">{s}</Badge>))}</div>
                </div>
                <div className="text-right">
                  <Badge className={`${stageBadge[selectedCandidate.stage]} text-sm capitalize mb-2`}>{selectedCandidate.stage}</Badge>
                  {selectedCandidate.match_score != null && (<div className="flex items-center gap-1 justify-end"><RiStarLine className="text-amber-500" /><span className={`text-2xl font-bold ${scoreColor(selectedCandidate.match_score)}`}>{selectedCandidate.match_score}</span></div>)}
                </div>
              </div>
            </CardContent>
          </Card>
          <Tabs defaultValue="overview" className="space-y-4">
            <TabsList className="rounded-xl">
              <TabsTrigger value="overview" className="rounded-xl gap-2"><RiEyeLine /> Overview</TabsTrigger>
              <TabsTrigger value="screening" className="rounded-xl gap-2"><RiQuestionLine /> Screening</TabsTrigger>
              <TabsTrigger value="communications" className="rounded-xl gap-2"><RiMailLine /> Communications</TabsTrigger>
            </TabsList>
            <TabsContent value="overview">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="glass-card rounded-xl shadow-md"><CardHeader><CardTitle className="text-base">Profile Summary</CardTitle></CardHeader><CardContent><p className="text-sm leading-relaxed">{selectedCandidate.profile_summary}</p></CardContent></Card>
                {selectedCandidate.match_score != null && (<Card className="glass-card rounded-xl shadow-md"><CardHeader><CardTitle className="text-base">Match Scores</CardTitle></CardHeader><CardContent>
                  <CompetencyBar label="Skills" score={selectedCandidate.skills_score || 0} color={chartColors[0]} />
                  <CompetencyBar label="Experience" score={selectedCandidate.experience_score || 0} color={chartColors[1]} />
                  <CompetencyBar label="Education" score={selectedCandidate.education_score || 0} color={chartColors[2]} />
                  <CompetencyBar label="Cultural Fit" score={selectedCandidate.cultural_fit_score || 0} color={chartColors[3]} />
                </CardContent></Card>)}
                {Array.isArray(selectedCandidate.strengths) && selectedCandidate.strengths.length > 0 && (
                  <Card className="glass-card rounded-xl shadow-md"><CardHeader><CardTitle className="text-base flex items-center gap-2"><RiThumbUpLine className="text-green-600" /> Strengths</CardTitle></CardHeader><CardContent><ul className="space-y-1">{selectedCandidate.strengths.map((s, i) => (<li key={i} className="text-sm flex items-start gap-2"><RiCheckLine className="text-green-600 mt-0.5 shrink-0" />{s}</li>))}</ul></CardContent></Card>
                )}
                {Array.isArray(selectedCandidate.gaps) && selectedCandidate.gaps.length > 0 && (
                  <Card className="glass-card rounded-xl shadow-md"><CardHeader><CardTitle className="text-base flex items-center gap-2"><RiThumbDownLine className="text-amber-600" /> Gaps</CardTitle></CardHeader><CardContent><ul className="space-y-1">{selectedCandidate.gaps.map((g, i) => (<li key={i} className="text-sm flex items-start gap-2"><RiAlertLine className="text-amber-600 mt-0.5 shrink-0" />{g}</li>))}</ul></CardContent></Card>
                )}
              </div>
            </TabsContent>
            <TabsContent value="screening">
              <div className="space-y-4">
                {questions.length === 0 && !evaluation && (
                  <Card className="glass-card rounded-xl shadow-md"><CardContent className="p-8 text-center">
                    <RiQuestionLine className="text-4xl text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground mb-4">No screening assessment yet. Generate questions to begin evaluation.</p>
                    <Button onClick={handleGenerateQuestions} disabled={!!loadingAgent} className="gap-2">{loadingAgent === 'evaluation-questions' ? <RiLoader4Line className="animate-spin" /> : <RiFileTextLine />} Generate Screening Questions</Button>
                  </CardContent></Card>
                )}
                {loadingAgent === 'evaluation-questions' && <AgentSkeleton lines={5} />}
                {questions.length > 0 && (
                  <Card className="glass-card rounded-xl shadow-md">
                    <CardHeader><CardTitle className="text-base">Screening Questions ({questions.length})</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                      {questions.map((q: any, i: number) => (
                        <div key={i} className="p-3 rounded-xl border bg-white/50">
                          <div className="flex items-center justify-between mb-2"><span className="text-xs font-medium text-muted-foreground uppercase">{q.category}</span><Badge variant="secondary" className="text-xs">Weight: {q.weight}</Badge></div>
                          <p className="text-sm font-medium mb-2">{q.question}</p>
                          <Textarea placeholder="Enter candidate response..." value={responses[`q${i}`] || ''} onChange={e => updateScreeningResponse(i, e.target.value)} rows={3} className="text-sm rounded-xl" />
                        </div>
                      ))}
                      <Button onClick={handleEvaluateResponses} disabled={!!loadingAgent} className="gap-2">{loadingAgent === 'evaluation-evaluate' ? <RiLoader4Line className="animate-spin" /> : <RiCheckLine />} Submit & Evaluate</Button>
                    </CardContent>
                  </Card>
                )}
                {loadingAgent === 'evaluation-evaluate' && <AgentSkeleton lines={5} />}
                {evaluation && (
                  <Card className="glass-card rounded-xl shadow-md">
                    <CardHeader><div className="flex items-center justify-between"><CardTitle className="text-base">Evaluation Results</CardTitle>
                      <Badge className={`text-sm ${(evaluation.recommendation || '').toLowerCase().includes('strong') && (evaluation.recommendation || '').toLowerCase().includes('yes') ? 'bg-green-600 text-white' : (evaluation.recommendation || '').toLowerCase().includes('yes') || (evaluation.recommendation || '').toLowerCase().includes('hire') ? 'bg-green-500 text-white' : (evaluation.recommendation || '').toLowerCase().includes('no') ? 'bg-red-500 text-white' : 'bg-amber-500 text-white'}`}>{evaluation.recommendation}</Badge>
                    </div></CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center gap-3"><span className="text-sm font-medium">Overall Score:</span><span className={`text-2xl font-bold ${scoreColor(evaluation.overall_score || 0)}`}>{evaluation.overall_score}</span><span className="text-sm text-muted-foreground">/ 100</span></div>
                      <p className="text-sm leading-relaxed">{evaluation.summary}</p>
                      <div className="grid grid-cols-2 gap-4">
                        <div><h4 className="text-sm font-medium flex items-center gap-1 mb-2"><RiThumbUpLine className="text-green-600" /> Strengths</h4><ul className="space-y-1">{Array.isArray(evaluation.strengths) && evaluation.strengths.map((s: string, i: number) => (<li key={i} className="text-sm flex items-start gap-1"><RiCheckLine className="text-green-600 mt-0.5 shrink-0" />{s}</li>))}</ul></div>
                        <div><h4 className="text-sm font-medium flex items-center gap-1 mb-2"><RiFlag2Line className="text-amber-600" /> Concerns</h4><ul className="space-y-1">{Array.isArray(evaluation.concerns) && evaluation.concerns.map((c: string, i: number) => (<li key={i} className="text-sm flex items-start gap-1"><RiAlertLine className="text-amber-600 mt-0.5 shrink-0" />{c}</li>))}</ul></div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>
            <TabsContent value="communications">
              <Card className="glass-card rounded-xl shadow-md">
                <CardHeader><div className="flex items-center justify-between"><CardTitle className="text-base">Communications</CardTitle>
                  <Button size="sm" className="gap-2" onClick={() => { setCommForm({ candidateName: selectedCandidate.name, candidateEmail: selectedCandidate.email || '', commType: 'Status Update', roleTitle: req?.title || '', notes: '' }); setActiveScreen('communications') }}><RiSendPlaneLine /> Send Update</Button>
                </div></CardHeader>
                <CardContent>
                  {commLogs.filter(l => l.candidate_name === selectedCandidate.name).length === 0 ? (<p className="text-sm text-muted-foreground text-center py-4">No communications sent yet</p>) : (
                    <div className="space-y-2">{commLogs.filter(l => l.candidate_name === selectedCandidate.name).map(l => (
                      <div key={l.id} className="p-3 rounded-xl border bg-white/50"><div className="flex items-center justify-between"><Badge variant="secondary" className="text-xs">{l.type}</Badge><span className="text-xs text-muted-foreground">{new Date(l.sent_at).toLocaleDateString()}</span></div><p className="text-sm font-medium mt-1">{l.subject}</p></div>
                    ))}</div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      )
    }
    const filtered = allCandidates.filter(c => !searchFilter || c.name.toLowerCase().includes(searchFilter.toLowerCase()))
    return (
      <div>
        <h1 className="text-2xl font-semibold tracking-tight mb-1">All Candidates</h1>
        <p className="text-sm text-muted-foreground mb-6">View and manage all candidates across requisitions</p>
        <div className="relative max-w-sm mb-4"><RiSearchLine className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Search candidates..." value={searchFilter} onChange={e => setSearchFilter(e.target.value)} className="pl-9 rounded-xl" /></div>
        {filtered.length === 0 ? (
          <Card className="glass-card rounded-xl shadow-md"><CardContent className="p-8 text-center"><RiUserSearchLine className="text-4xl text-muted-foreground mx-auto mb-3" /><p className="text-muted-foreground">No candidates yet. Source candidates from a job requisition to get started.</p><Button className="mt-4" onClick={() => setActiveScreen('requisitions')}>Go to Requisitions</Button></CardContent></Card>
        ) : (
          <div className="space-y-2">{filtered.map(c => {
            const req = getReqForCandidate(c.id)
            return (<Card key={c.id} className="glass-card rounded-xl shadow-sm cursor-pointer hover:shadow-md transition-shadow" onClick={() => setSelectedCandidateId(c.id)}>
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-4"><div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center"><RiUserLine className="text-primary" /></div><div><p className="text-sm font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.current_title} at {c.current_company}</p></div></div>
                <div className="flex items-center gap-3"><span className="text-xs text-muted-foreground">{req?.title || ''}</span><Badge className={`${stageBadge[c.stage]} text-xs capitalize`}>{c.stage}</Badge>{c.match_score ? <span className={`text-sm font-bold ${scoreColor(c.match_score)}`}>{c.match_score}</span> : null}</div>
              </CardContent>
            </Card>)
          })}</div>
        )}
      </div>
    )
  }

  // ══════════════════════════════════════════
  // INTERVIEWS
  // ══════════════════════════════════════════
  const InterviewsScreen = () => {
    const screenedCands = allCandidates.filter(c => c.stage === 'screened')
    const interviewingCands = allCandidates.filter(c => c.stage === 'interviewing')
    return (
      <div>
        <h1 className="text-2xl font-semibold tracking-tight mb-1">Interviews</h1>
        <p className="text-sm text-muted-foreground mb-6">Schedule and analyze candidate interviews</p>
        <StatusBanner />
        <Tabs value={interviewTab} onValueChange={setInterviewTab} className="space-y-4">
          <TabsList className="rounded-xl"><TabsTrigger value="schedule" className="rounded-xl gap-2"><RiCalendarLine /> Schedule</TabsTrigger><TabsTrigger value="review" className="rounded-xl gap-2"><RiBarChartLine /> Review & Analysis</TabsTrigger></TabsList>
          <TabsContent value="schedule">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="glass-card rounded-xl shadow-md">
                <CardHeader><CardTitle className="text-base">Candidates Ready for Interview ({screenedCands.length})</CardTitle></CardHeader>
                <CardContent>
                  {screenedCands.length === 0 ? (<p className="text-sm text-muted-foreground text-center py-4">No candidates at screened stage. Complete screening assessments first.</p>) : (
                    <div className="space-y-2">{screenedCands.map(c => (
                      <div key={c.id} className="flex items-center gap-3 p-3 rounded-xl border bg-white/50"><Checkbox checked={checkedIds.includes(c.id)} onCheckedChange={() => toggleCheck(c.id)} /><div className="flex-1"><p className="text-sm font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.current_title}</p></div>{c.evaluation?.overall_score && <span className={`text-sm font-semibold ${scoreColor(c.evaluation.overall_score)}`}>{c.evaluation.overall_score}</span>}</div>
                    ))}</div>
                  )}
                </CardContent>
              </Card>
              <Card className="glass-card rounded-xl shadow-md">
                <CardHeader><CardTitle className="text-base">Scheduling Configuration</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div><Label className="text-sm">Candidate Email</Label><Input value={schedForm.candidateEmail} onChange={e => setSchedForm(p => ({ ...p, candidateEmail: e.target.value }))} placeholder="candidate@email.com" className="rounded-xl mt-1" /></div>
                  <div><Label className="text-sm">Interviewer Email(s)</Label><Input value={schedForm.interviewerEmails} onChange={e => setSchedForm(p => ({ ...p, interviewerEmails: e.target.value }))} placeholder="interviewer1@company.com, interviewer2@company.com" className="rounded-xl mt-1" /></div>
                  <div className="grid grid-cols-2 gap-3"><div><Label className="text-sm">Start Date</Label><Input type="date" value={schedForm.startDate} onChange={e => setSchedForm(p => ({ ...p, startDate: e.target.value }))} className="rounded-xl mt-1" /></div><div><Label className="text-sm">End Date</Label><Input type="date" value={schedForm.endDate} onChange={e => setSchedForm(p => ({ ...p, endDate: e.target.value }))} className="rounded-xl mt-1" /></div></div>
                  <div><Label className="text-sm">Duration</Label><Select value={schedForm.duration} onValueChange={v => setSchedForm(p => ({ ...p, duration: v }))}><SelectTrigger className="rounded-xl mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="30">30 minutes</SelectItem><SelectItem value="45">45 minutes</SelectItem><SelectItem value="60">60 minutes</SelectItem><SelectItem value="90">90 minutes</SelectItem></SelectContent></Select></div>
                  <Button className="w-full gap-2" onClick={handleScheduleInterviews} disabled={!!loadingAgent || checkedIds.length === 0 || !schedForm.interviewerEmails.trim()}>{loadingAgent === 'scheduler' ? <RiLoader4Line className="animate-spin" /> : <RiCalendarLine />} Schedule Interviews</Button>
                </CardContent>
              </Card>
            </div>
            {loadingAgent === 'scheduler' && <AgentSkeleton lines={4} />}
            {schedResults && (
              <Card className="glass-card rounded-xl shadow-md mt-4">
                <CardHeader><CardTitle className="text-base">Scheduled Interviews</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-sm mb-3">{schedResults.scheduling_summary}</p>
                  <div className="space-y-2">{Array.isArray(schedResults.scheduled_interviews) && schedResults.scheduled_interviews.map((si: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl border bg-white/50"><div><p className="text-sm font-medium">{si.candidate_name}</p><p className="text-xs text-muted-foreground">{si.interview_date} at {si.interview_time} - {si.duration_minutes} min</p></div>
                      <div className="flex items-center gap-3"><span className="flex items-center gap-1 text-xs">{si.calendar_event_created ? <RiCheckLine className="text-green-600" /> : <RiCloseLine className="text-red-600" />} Calendar</span><span className="flex items-center gap-1 text-xs">{si.confirmation_email_sent ? <RiCheckLine className="text-green-600" /> : <RiCloseLine className="text-red-600" />} Email</span></div>
                    </div>
                  ))}</div>
                  {Array.isArray(schedResults.conflicts_found) && schedResults.conflicts_found.length > 0 && (
                    <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200"><p className="text-sm font-medium text-amber-800 flex items-center gap-1"><RiAlertLine /> Conflicts Found</p>{schedResults.conflicts_found.map((cf: string, i: number) => (<p key={i} className="text-xs text-amber-700 mt-1">{cf}</p>))}</div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
          <TabsContent value="review">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="glass-card rounded-xl shadow-md">
                <CardHeader><CardTitle className="text-base">Interviews to Review</CardTitle></CardHeader>
                <CardContent>
                  {interviewingCands.length === 0 ? (<p className="text-sm text-muted-foreground text-center py-4">No interviews to review yet.</p>) : (
                    <div className="space-y-2">{interviewingCands.map(c => {
                      const req = getReqForCandidate(c.id)
                      return (<div key={c.id} className={`p-3 rounded-xl border cursor-pointer transition-colors ${analysisCandidate === c.id ? 'bg-primary/5 border-primary' : 'bg-white/50 hover:bg-white/80'}`}
                        onClick={() => { setAnalysisCandidate(c.id); setAnalysisForm(p => ({ ...p, candidateName: c.name, roleTitle: req?.title || '' })) }}>
                        <p className="text-sm font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{req?.title || ''}</p>{c.interview_analysis && <Badge variant="secondary" className="text-xs mt-1">Analyzed</Badge>}
                      </div>)
                    })}</div>
                  )}
                </CardContent>
              </Card>
              <div className="lg:col-span-2 space-y-4">
                <Card className="glass-card rounded-xl shadow-md">
                  <CardHeader><CardTitle className="text-base">Interview Analysis</CardTitle></CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-3"><div><Label className="text-sm">Candidate Name</Label><Input value={analysisForm.candidateName} onChange={e => setAnalysisForm(p => ({ ...p, candidateName: e.target.value }))} className="rounded-xl mt-1" /></div><div><Label className="text-sm">Role Title</Label><Input value={analysisForm.roleTitle} onChange={e => setAnalysisForm(p => ({ ...p, roleTitle: e.target.value }))} className="rounded-xl mt-1" /></div></div>
                    <div><Label className="text-sm">Interview Transcript / Notes</Label><Textarea value={analysisForm.transcript} onChange={e => setAnalysisForm(p => ({ ...p, transcript: e.target.value }))} rows={10} className="rounded-xl mt-1 text-sm" placeholder="Paste interview transcript or notes here..." /></div>
                    <Button className="gap-2" onClick={handleAnalyzeInterview} disabled={!!loadingAgent || !analysisForm.transcript.trim()}>{loadingAgent === 'analysis' ? <RiLoader4Line className="animate-spin" /> : <RiBarChartLine />} Analyze Interview</Button>
                  </CardContent>
                </Card>
                {loadingAgent === 'analysis' && <AgentSkeleton lines={6} />}
                {analysisResult && (
                  <Card className="glass-card rounded-xl shadow-md">
                    <CardHeader><div className="flex items-center justify-between"><CardTitle className="text-base">Evaluation Report</CardTitle>
                      <Badge className={`text-sm ${(analysisResult.recommendation || '').toLowerCase().includes('strong hire') ? 'bg-green-600 text-white' : (analysisResult.recommendation || '').toLowerCase().includes('hire') ? 'bg-green-500 text-white' : (analysisResult.recommendation || '').toLowerCase().includes('no') ? 'bg-red-500 text-white' : 'bg-amber-500 text-white'}`}>{analysisResult.recommendation}</Badge>
                    </div></CardHeader>
                    <CardContent className="space-y-6">
                      <div className="flex items-center gap-3"><span className="text-sm font-medium">Overall Score:</span><span className={`text-3xl font-bold ${scoreColor(analysisResult.overall_score || 0)}`}>{analysisResult.overall_score}</span><span className="text-sm text-muted-foreground">/ 100</span></div>
                      {analysisResult.competency_scores && (<div><h4 className="text-sm font-medium mb-3">Competency Scores</h4>
                        <CompetencyBar label="Technical" score={analysisResult.competency_scores.technical || 0} color={chartColors[0]} />
                        <CompetencyBar label="Problem Solving" score={analysisResult.competency_scores.problem_solving || 0} color={chartColors[1]} />
                        <CompetencyBar label="Communication" score={analysisResult.competency_scores.communication || 0} color={chartColors[2]} />
                        <CompetencyBar label="Leadership" score={analysisResult.competency_scores.leadership || 0} color={chartColors[3]} />
                        <CompetencyBar label="Cultural Alignment" score={analysisResult.competency_scores.cultural_alignment || 0} color={chartColors[4]} />
                        <CompetencyBar label="Domain Expertise" score={analysisResult.competency_scores.domain_expertise || 0} color={chartColors[5]} />
                      </div>)}
                      {analysisResult.executive_summary && (<div><h4 className="text-sm font-medium mb-2">Executive Summary</h4><p className="text-sm leading-relaxed text-muted-foreground">{analysisResult.executive_summary}</p></div>)}
                      <div className="grid grid-cols-2 gap-4">
                        <div><h4 className="text-sm font-medium flex items-center gap-1 mb-2"><RiTrophyLine className="text-green-600" /> Key Insights</h4><ul className="space-y-1">{Array.isArray(analysisResult.key_insights) && analysisResult.key_insights.map((k: string, i: number) => (<li key={i} className="text-sm flex items-start gap-1"><RiCheckLine className="text-green-600 mt-0.5 shrink-0" />{k}</li>))}</ul></div>
                        <div><h4 className="text-sm font-medium flex items-center gap-1 mb-2"><RiFlag2Line className="text-red-500" /> Red Flags</h4><ul className="space-y-1">{Array.isArray(analysisResult.red_flags) && analysisResult.red_flags.length > 0 ? analysisResult.red_flags.map((r: string, i: number) => (<li key={i} className="text-sm flex items-start gap-1 text-red-700"><RiAlertLine className="mt-0.5 shrink-0" />{r}</li>)) : <li className="text-sm text-muted-foreground">None identified</li>}</ul></div>
                      </div>
                      {Array.isArray(analysisResult.follow_up_questions) && analysisResult.follow_up_questions.length > 0 && (<div><h4 className="text-sm font-medium mb-2">Suggested Follow-up Questions</h4><ul className="space-y-1">{analysisResult.follow_up_questions.map((q: string, i: number) => (<li key={i} className="text-sm flex items-start gap-1"><RiQuestionLine className="text-muted-foreground mt-0.5 shrink-0" />{q}</li>))}</ul></div>)}
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    )
  }

  // ══════════════════════════════════════════
  // OFFERS
  // ══════════════════════════════════════════
  const OffersScreen = () => {
    const eligibleCands = allCandidates.filter(c => ['interviewing', 'screened', 'matched', 'offer'].includes(c.stage))
    const selectedOfferCand = offerCandidateId ? allCandidates.find(c => c.id === offerCandidateId) : null
    return (
      <div>
        <h1 className="text-2xl font-semibold tracking-tight mb-1">Offers & Compensation</h1>
        <p className="text-sm text-muted-foreground mb-6">Prepare competitive compensation packages</p>
        <StatusBanner />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="glass-card rounded-xl shadow-md">
            <CardHeader><CardTitle className="text-base">Select Candidate</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Select value={offerCandidateId || ''} onValueChange={v => { setOfferCandidateId(v); const c = allCandidates.find(x => x.id === v); const r = c ? getReqForCandidate(c.id) : null; if (r) setOfferForm(p => ({ ...p, roleTitle: r.title, location: r.location })) }}>
                <SelectTrigger className="rounded-xl"><SelectValue placeholder="Choose a candidate..." /></SelectTrigger>
                <SelectContent>{eligibleCands.map(c => (<SelectItem key={c.id} value={c.id}>{c.name} - {c.current_title}</SelectItem>))}</SelectContent>
              </Select>
              {selectedOfferCand && (<div className="space-y-3"><Separator /><div><p className="text-sm font-medium">{selectedOfferCand.name}</p><p className="text-xs text-muted-foreground">{selectedOfferCand.current_title} at {selectedOfferCand.current_company}</p><p className="text-xs text-muted-foreground mt-1">{selectedOfferCand.location} - {selectedOfferCand.years_experience} yrs exp</p></div>
                {selectedOfferCand.match_score != null && <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">Match:</span><span className={`text-sm font-bold ${scoreColor(selectedOfferCand.match_score)}`}>{selectedOfferCand.match_score}</span></div>}
                {selectedOfferCand.evaluation && <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">Screening:</span><Badge variant="secondary" className="text-xs">{selectedOfferCand.evaluation.recommendation}</Badge></div>}
                {selectedOfferCand.interview_analysis && <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">Interview:</span><Badge variant="secondary" className="text-xs">{selectedOfferCand.interview_analysis.recommendation}</Badge></div>}
              </div>)}
            </CardContent>
          </Card>
          <div className="lg:col-span-2 space-y-4">
            <Card className="glass-card rounded-xl shadow-md">
              <CardHeader><CardTitle className="text-base">Compensation Parameters</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3"><div><Label className="text-sm">Role Title</Label><Input value={offerForm.roleTitle} onChange={e => setOfferForm(p => ({ ...p, roleTitle: e.target.value }))} className="rounded-xl mt-1" /></div><div><Label className="text-sm">Location</Label><Input value={offerForm.location} onChange={e => setOfferForm(p => ({ ...p, location: e.target.value }))} className="rounded-xl mt-1" /></div></div>
                <div><Label className="text-sm">Experience Level</Label><Input value={offerForm.experience} onChange={e => setOfferForm(p => ({ ...p, experience: e.target.value }))} placeholder="e.g., Senior, 5+ years" className="rounded-xl mt-1" /></div>
                <div className="grid grid-cols-3 gap-3"><div><Label className="text-sm">Min Salary ($)</Label><Input type="number" value={offerForm.minSalary} onChange={e => setOfferForm(p => ({ ...p, minSalary: e.target.value }))} className="rounded-xl mt-1" placeholder="120000" /></div><div><Label className="text-sm">Max Salary ($)</Label><Input type="number" value={offerForm.maxSalary} onChange={e => setOfferForm(p => ({ ...p, maxSalary: e.target.value }))} className="rounded-xl mt-1" placeholder="180000" /></div><div><Label className="text-sm">Expected ($)</Label><Input type="number" value={offerForm.expectedSalary} onChange={e => setOfferForm(p => ({ ...p, expectedSalary: e.target.value }))} className="rounded-xl mt-1" placeholder="150000" /></div></div>
                <Button className="w-full gap-2" onClick={handlePrepareOffer} disabled={!!loadingAgent || !offerForm.roleTitle.trim() || !offerForm.minSalary || !offerForm.maxSalary}>{loadingAgent === 'compensation' ? <RiLoader4Line className="animate-spin" /> : <RiMoneyDollarCircleLine />} Prepare Offer</Button>
              </CardContent>
            </Card>
            {loadingAgent === 'compensation' && <AgentSkeleton lines={6} />}
            {offerResult && (
              <Card className="glass-card rounded-xl shadow-md">
                <CardHeader><div className="flex items-center justify-between"><CardTitle className="text-base">Offer Recommendation</CardTitle>{offerResult.market_percentile && <Badge variant="secondary" className="text-sm">P{offerResult.market_percentile} Market</Badge>}</div></CardHeader>
                <CardContent className="space-y-5">
                  {offerResult.base_salary && (<div><h4 className="text-sm font-medium mb-2">Base Salary Range</h4><div className="flex items-center gap-2 mb-1"><span className="text-xs text-muted-foreground w-20">${(offerResult.base_salary.minimum || 0).toLocaleString()}</span><div className="flex-1 h-6 bg-muted rounded-full relative overflow-hidden">{(() => { const min = offerResult.base_salary.minimum || 0; const max = offerResult.base_salary.maximum || 1; const rec = offerResult.base_salary.recommended || 0; const pct = max > min ? ((rec - min) / (max - min)) * 100 : 50; return <div className="absolute h-full bg-green-500 rounded-full" style={{ width: `${pct}%` }}><span className="absolute right-1 top-1/2 -translate-y-1/2 text-xs font-semibold text-white">${rec.toLocaleString()}</span></div> })()}</div><span className="text-xs text-muted-foreground w-20 text-right">${(offerResult.base_salary.maximum || 0).toLocaleString()}</span></div></div>)}
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div className="p-3 rounded-xl bg-muted/50"><p className="text-xs text-muted-foreground">Signing Bonus</p><p className="text-lg font-semibold">${(offerResult.signing_bonus || 0).toLocaleString()}</p></div>
                    <div className="p-3 rounded-xl bg-muted/50"><p className="text-xs text-muted-foreground">Annual Bonus</p><p className="text-lg font-semibold">{offerResult.annual_bonus_percent || 0}%</p></div>
                    <div className="p-3 rounded-xl bg-muted/50"><p className="text-xs text-muted-foreground">Total Comp</p><p className="text-lg font-semibold">${(offerResult.total_compensation || 0).toLocaleString()}</p></div>
                  </div>
                  {Array.isArray(offerResult.benefits_highlights) && offerResult.benefits_highlights.length > 0 && (<div><h4 className="text-sm font-medium mb-2">Benefits</h4><div className="flex flex-wrap gap-2">{offerResult.benefits_highlights.map((b: string, i: number) => (<Badge key={i} variant="secondary" className="text-xs">{b}</Badge>))}</div></div>)}
                  {offerResult.market_comparison && (<div><h4 className="text-sm font-medium mb-2">Market Analysis</h4><p className="text-sm text-muted-foreground">{offerResult.market_comparison}</p></div>)}
                  <div className="grid grid-cols-2 gap-4">
                    {Array.isArray(offerResult.negotiation_talking_points) && offerResult.negotiation_talking_points.length > 0 && (<div><h4 className="text-sm font-medium mb-2">Talking Points</h4><ul className="space-y-1">{offerResult.negotiation_talking_points.map((t: string, i: number) => (<li key={i} className="text-xs flex items-start gap-1"><RiCheckLine className="text-green-600 mt-0.5 shrink-0" />{t}</li>))}</ul></div>)}
                    {Array.isArray(offerResult.negotiation_levers) && offerResult.negotiation_levers.length > 0 && (<div><h4 className="text-sm font-medium mb-2">Negotiation Levers</h4><ul className="space-y-1">{offerResult.negotiation_levers.map((l: string, i: number) => (<li key={i} className="text-xs flex items-start gap-1"><RiArrowUpLine className="text-blue-600 mt-0.5 shrink-0" />{l}</li>))}</ul></div>)}
                  </div>
                  <Separator />
                  <Button className="gap-2" onClick={() => { if (selectedOfferCand) handleSendCommunication({ name: selectedOfferCand.name, email: selectedOfferCand.email || '', type: 'Offer Letter', role: offerForm.roleTitle, notes: `Offer: Base $${offerResult.base_salary?.recommended?.toLocaleString() || 'TBD'}, Total $${offerResult.total_compensation?.toLocaleString() || 'TBD'}` }) }} disabled={!!loadingAgent || !selectedOfferCand}>{loadingAgent === 'communication' ? <RiLoader4Line className="animate-spin" /> : <RiSendPlaneLine />} Send Offer Letter</Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    )
  }

  // ══════════════════════════════════════════
  // COMMUNICATIONS
  // ══════════════════════════════════════════
  const CommunicationsScreen = () => (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight mb-1">Communications</h1>
      <p className="text-sm text-muted-foreground mb-6">Send and track candidate communications</p>
      <StatusBanner />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="glass-card rounded-xl shadow-md">
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><RiSendPlaneLine /> Quick Compose</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3"><div><Label className="text-sm">Candidate Name</Label><Input value={commForm.candidateName} onChange={e => setCommForm(p => ({ ...p, candidateName: e.target.value }))} className="rounded-xl mt-1" /></div><div><Label className="text-sm">Candidate Email</Label><Input value={commForm.candidateEmail} onChange={e => setCommForm(p => ({ ...p, candidateEmail: e.target.value }))} placeholder="candidate@email.com" className="rounded-xl mt-1" /></div></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-sm">Communication Type</Label><Select value={commForm.commType} onValueChange={v => setCommForm(p => ({ ...p, commType: v }))}><SelectTrigger className="rounded-xl mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Status Update">Status Update</SelectItem><SelectItem value="Rejection">Rejection</SelectItem><SelectItem value="Next Steps">Next Steps</SelectItem><SelectItem value="Interview Invitation">Interview Invitation</SelectItem><SelectItem value="Offer Letter">Offer Letter</SelectItem></SelectContent></Select></div>
              <div><Label className="text-sm">Role Title</Label><Input value={commForm.roleTitle} onChange={e => setCommForm(p => ({ ...p, roleTitle: e.target.value }))} className="rounded-xl mt-1" /></div>
            </div>
            <div><Label className="text-sm">Custom Notes</Label><Textarea value={commForm.notes} onChange={e => setCommForm(p => ({ ...p, notes: e.target.value }))} rows={4} className="rounded-xl mt-1 text-sm" placeholder="Add any custom notes for the email..." /></div>
            <Button className="w-full gap-2" onClick={() => handleSendCommunication()} disabled={!!loadingAgent || !commForm.candidateName.trim() || !commForm.candidateEmail.trim()}>{loadingAgent === 'communication' ? <RiLoader4Line className="animate-spin" /> : <RiMailLine />} Send Communication</Button>
          </CardContent>
        </Card>
        <div className="space-y-4">
          {commResult && (
            <Card className="glass-card rounded-xl shadow-md">
              <CardHeader><div className="flex items-center justify-between"><CardTitle className="text-base">Email Preview</CardTitle><Badge variant={commResult.email_sent ? 'default' : 'secondary'} className="text-xs">{commResult.email_sent ? 'Sent' : commResult.status || 'Draft'}</Badge></div></CardHeader>
              <CardContent><div className="space-y-2 text-sm"><div className="flex gap-2"><span className="text-muted-foreground w-12">To:</span><span>{commResult.recipient_email}</span></div><div className="flex gap-2"><span className="text-muted-foreground w-12">Subj:</span><span className="font-medium">{commResult.subject}</span></div><Separator /><p className="whitespace-pre-wrap text-sm leading-relaxed">{commResult.email_body}</p></div></CardContent>
            </Card>
          )}
          <Card className="glass-card rounded-xl shadow-md">
            <CardHeader><CardTitle className="text-base">Communication History ({commLogs.length})</CardTitle></CardHeader>
            <CardContent>
              {commLogs.length === 0 ? (<p className="text-sm text-muted-foreground text-center py-4">No communications sent yet</p>) : (
                <ScrollArea className="h-[400px]"><div className="space-y-2">{commLogs.slice().reverse().map(l => (
                  <div key={l.id} className="p-3 rounded-xl border bg-white/50"><div className="flex items-center justify-between"><p className="text-sm font-medium">{l.candidate_name}</p><span className="text-xs text-muted-foreground">{new Date(l.sent_at).toLocaleDateString()}</span></div><div className="flex items-center gap-2 mt-1"><Badge variant="secondary" className="text-xs">{l.type}</Badge><span className="text-xs text-muted-foreground truncate">{l.subject}</span></div></div>
                ))}</div></ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )

  const renderScreen = () => {
    switch (activeScreen) {
      case 'dashboard': return <DashboardScreen />
      case 'requisitions': return <RequisitionsScreen />
      case 'candidates': return <CandidateScreen />
      case 'interviews': return <InterviewsScreen />
      case 'offers': return <OffersScreen />
      case 'communications': return <CommunicationsScreen />
      default: return <DashboardScreen />
    }
  }

  // ══════════════════════════════════════════
  // LAYOUT
  // ══════════════════════════════════════════
  return (
    <div className="flex h-screen overflow-hidden">
      <aside className={`${sidebarCollapsed ? 'w-16' : 'w-60'} transition-all duration-200 flex flex-col border-r border-[hsl(214,32%,91%)] bg-[hsl(210,40%,97%)] shrink-0`}>
        <div className="flex items-center gap-3 p-4 border-b border-[hsl(214,32%,91%)]">
          {!sidebarCollapsed && (<div className="flex items-center gap-2"><div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center"><RiTeamLine className="text-primary-foreground text-lg" /></div><span className="font-semibold text-sm tracking-tight">RecruitFlow AI</span></div>)}
          <Button variant="ghost" size="sm" className={`${sidebarCollapsed ? 'mx-auto' : 'ml-auto'}`} onClick={() => setSidebarCollapsed(!sidebarCollapsed)}><RiMenuLine /></Button>
        </div>
        <nav className="flex-1 p-2 space-y-1">
          {navItems.map(item => {
            const isActive = activeScreen === item.id
            return (
              <button key={item.id} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${isActive ? 'bg-[hsl(222,47%,11%)] text-[hsl(210,40%,98%)]' : 'text-[hsl(222,47%,11%)] hover:bg-[hsl(210,40%,94%)]'}`}
                onClick={() => { setActiveScreen(item.id); setSelectedCandidateId(null); if (item.id !== 'requisitions') setSelectedReqId(null) }}>
                <item.icon className="text-lg shrink-0" />{!sidebarCollapsed && <span className="font-medium">{item.label}</span>}
              </button>
            )
          })}
        </nav>
        {!sidebarCollapsed && (<div className="p-4 border-t border-[hsl(214,32%,91%)]"><div className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center"><RiUserLine className="text-primary text-sm" /></div><div><p className="text-xs font-medium">Recruiter</p><p className="text-xs text-muted-foreground">Talent Team</p></div></div></div>)}
      </aside>
      <main className="flex-1 overflow-auto gradient-bg">
        <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">{renderScreen()}</div>
      </main>
    </div>
  )
}
