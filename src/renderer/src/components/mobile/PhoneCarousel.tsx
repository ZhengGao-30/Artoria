import { useState } from 'react'
import type React from 'react'
import { Check, ChevronDown, Lock } from 'lucide-react'
import { ArtStarGlyph } from '@/app-shell/chrome/ArtStarGlyph'
import { useTranslate } from '@/i18n/use-translate'
import { ArtoriaStarlightCrest } from './ArtoriaStarlightCrest'

type ShowcaseBay = 'research' | 'engineering' | 'custom'
type ShowcaseTab = 'chat' | 'duty' | 'terminal' | 'workspaces'

const SHOWCASE_WORKSPACES = [
  { id: 'ws-1', name: 'artoria-2 · main', path: '~/workspaces/artoria-2', gem: '工' },
  { id: 'ws-2', name: 'feat/remote-hub', path: 'worktree · 3 处改动', gem: '远' },
  { id: 'ws-3', name: 'paper-atlas', path: '文件夹工作区 · 科研', gem: '研' }
] as const

const TERMINAL_QUICK_KEYS = ['Esc', 'Tab', 'Ctrl+C', '↑', '↓', 'Enter'] as const

export function PhoneCarousel({ hostHint }: { hostHint?: string | null } = {}): React.JSX.Element {
  const t = useTranslate()
  const [activeBay, setActiveBay] = useState<ShowcaseBay>('research')
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('chat')
  const [approved, setApproved] = useState(false)
  const [activeWsId, setActiveWsId] = useState<string>(SHOWCASE_WORKSPACES[0].id)
  const [termNote, setTermNote] = useState('pnpm check:code-quality:changed')

  const bayIndex = activeBay === 'research' ? 0 : activeBay === 'engineering' ? 1 : 2
  const tabIndex =
    activeTab === 'chat' ? 0 : activeTab === 'duty' ? 1 : activeTab === 'terminal' ? 2 : 3
  const currentWs = SHOWCASE_WORKSPACES.find((ws) => ws.id === activeWsId) ?? SHOWCASE_WORKSPACES[0]

  const baySummary =
    activeBay === 'research'
      ? t('artoria.remote.preview.bayResearch', '科研舱 · 前台 AI 已就绪，正在跟进论文实验复现')
      : activeBay === 'engineering'
        ? t('artoria.remote.preview.bayEngineering', '工程舱 · 前台 AI 已就绪，正在守护主干分支')
        : t('artoria.remote.preview.bayCustom', '自定义舱 ·「星穹评审团」多专员编队待命')

  return (
    <div
      className="art-remote-phone-col"
      aria-label={t('artoria.remote.preview.ariaLabel', 'Artoria 星穹移动指挥舱预览')}
    >
      <div className="art-remote-cap">
        <ArtStarGlyph size={13} />
        <b>{t('artoria.remote.preview.badge', '移动 Web 实时交互预览')}</b>
        <span>{t('artoria.remote.preview.subtitle', 'Artoria 星穹移动指挥舱')}</span>
        <em>390 × 700</em>
      </div>

      <div className="art-remote-phone-bezel">
        <div className="art-remote-phone-screen">
          {/* Simulated Mobile Browser HTTPS Bar */}
          <div className="art-remote-phone-addr">
            <Lock size={11} className="art-remote-emerald-ico" aria-hidden />
            <b>{hostHint || 'artoria-star.trycloudflare.com'}</b>
          </div>

          {/* Mobile Top Bar */}
          <div className="art-remote-phone-topbar">
            <ArtoriaStarlightCrest size={24} />
            <span className="art-remote-phone-wm">Artoria</span>
            <span className="art-remote-phone-e2ee">
              <i className="art-remote-dot is-live" aria-hidden />
              E2EE
            </span>
            <button
              type="button"
              className="art-remote-phone-ws-pill"
              onClick={() => setActiveTab('workspaces')}
            >
              <span>{currentWs.name}</span>
              <ChevronDown size={13} aria-hidden />
            </button>
          </div>

          {/* Three-Bay Switch */}
          <div
            className="art-remote-phone-bays"
            role="group"
            aria-label={t('artoria.remote.preview.bayGroup', '三舱切换')}
            data-bay-idx={bayIndex}
          >
            <i aria-hidden />
            <button
              type="button"
              aria-pressed={activeBay === 'research'}
              onClick={() => setActiveBay('research')}
            >
              {t('artoria.wp2.bay.research', '科研')}
            </button>
            <button
              type="button"
              aria-pressed={activeBay === 'engineering'}
              onClick={() => setActiveBay('engineering')}
            >
              {t('artoria.wp2.bay.engineering', '工程')}
            </button>
            <button
              type="button"
              aria-pressed={activeBay === 'custom'}
              onClick={() => setActiveBay('custom')}
            >
              {t('artoria.remote.preview.customBay', '自定义')}
            </button>
          </div>

          {/* Active Viewport */}
          <div className="art-remote-phone-body">
            {activeTab === 'chat' ? (
              <div className="art-remote-phone-view">
                <div className="art-remote-phone-note">{baySummary}</div>
                <div className="art-remote-phone-msg is-me">
                  <p>
                    {t(
                      'artoria.remote.preview.userMsg',
                      '把 ablation 第 3 组重新跑一遍，学习率换成 3e-4。'
                    )}
                  </p>
                </div>
                <div className="art-remote-phone-msg">
                  <span className="art-remote-phone-av" aria-hidden>
                    <ArtStarGlyph size={13} />
                  </span>
                  <p>
                    {t(
                      'artoria.remote.preview.aiMsg',
                      '收到。Claude 已更新配置，Gemini 正在核对基线表。执行前请确认：'
                    )}
                  </p>
                </div>
                <div
                  className="art-remote-panel art-remote-phone-approve"
                  data-approved={approved ? 'true' : undefined}
                >
                  <div className="art-remote-phone-approve-head">
                    <ArtStarGlyph size={12} />
                    <b>
                      {approved
                        ? t('artoria.remote.preview.approvedTitle', '已批准 · 正在执行')
                        : t('artoria.remote.preview.waitApproval', '等待你的远程批准')}
                    </b>
                  </div>
                  <code>python train.py --cfg abl3.yaml --lr 3e-4</code>
                  <div className="art-remote-phone-approve-acts">
                    <button
                      type="button"
                      className={approved ? 'art-remote-btn is-sm' : 'art-remote-btn is-cta is-sm'}
                      onClick={() => setApproved((prev) => !prev)}
                    >
                      {approved
                        ? t('artoria.remote.preview.approvedBtn', '已批准 ✓')
                        : t('artoria.remote.preview.approveBtn', '批准执行')}
                    </button>
                    <button
                      type="button"
                      className="art-remote-btn is-sm"
                      onClick={() => setActiveTab('duty')}
                    >
                      {t('artoria.remote.preview.viewDutyBtn', '查看值班室')}
                    </button>
                  </div>
                </div>
              </div>
            ) : activeTab === 'duty' ? (
              <div className="art-remote-phone-view">
                <div className="art-remote-phone-note">
                  {t('artoria.remote.preview.dutyHeader', '星穹值班室 · 2 位专员实时执勤中')}
                </div>
                <div className="art-remote-panel art-remote-phone-worker">
                  <div className="art-remote-phone-worker-top">
                    <b>Claude · 首席工程</b>
                    <small>
                      <i className="art-remote-dot is-live" aria-hidden />
                      {t('astralChat.desk.stateWorking', '工作中')}
                    </small>
                  </div>
                  <p>改写 abl3.yaml 并补齐 seed 扫描验证脚本</p>
                  <div className="art-remote-phone-bar">
                    <b data-pct="68" />
                  </div>
                </div>
                <div className="art-remote-panel art-remote-phone-worker">
                  <div className="art-remote-phone-worker-top">
                    <b>Gemini · 文献与数据</b>
                    <small>
                      <i className="art-remote-dot is-live" aria-hidden />
                      {t('astralChat.desk.stateWorking', '工作中')}
                    </small>
                  </div>
                  <p>核对基线表 Table 2 与原论文指标差异</p>
                  <div className="art-remote-phone-bar">
                    <b data-pct="42" />
                  </div>
                </div>
              </div>
            ) : activeTab === 'terminal' ? (
              <div className="art-remote-phone-view">
                <pre className="art-remote-phone-term">
                  <span className="is-dim">Artoria 星穹终端 · E2EE 已连接桌面工作台</span>
                  {'\n'}
                  <span className="is-em">artoria</span> <span className="is-dim">~/artoria-2</span>{' '}
                  <span className="is-gold">✦</span> {termNote}
                  {'\n'}
                  <span className="is-em">✓</span> Changed-code quality gate passed
                  {'\n'}
                  <span className="is-em">artoria</span> <span className="is-dim">~/artoria-2</span>{' '}
                  <span className="is-gold">✦</span> <span className="art-remote-phone-cur" />
                </pre>
                <div className="art-remote-phone-keys">
                  {TERMINAL_QUICK_KEYS.map((keyLabel) => (
                    <button
                      key={keyLabel}
                      type="button"
                      className={
                        keyLabel === 'Enter'
                          ? 'art-remote-btn is-cta is-sm'
                          : 'art-remote-btn is-sm'
                      }
                      onClick={() =>
                        setTermNote(
                          keyLabel === 'Ctrl+C'
                            ? '^C (已中断当前前台命令)'
                            : keyLabel === '↑'
                              ? 'git status --short'
                              : 'pnpm check:code-quality:changed'
                        )
                      }
                    >
                      {keyLabel}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="art-remote-phone-view">
                <div className="art-remote-phone-note">
                  {t('artoria.remote.preview.wsNote', '项目与工作树 · 轻点即可无缝切换')}
                </div>
                {SHOWCASE_WORKSPACES.map((ws) => {
                  const selected = ws.id === currentWs.id
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      aria-pressed={selected}
                      className="art-remote-panel art-remote-phone-wsc"
                      onClick={() => setActiveWsId(ws.id)}
                    >
                      <span className="art-remote-phone-gem">{ws.gem}</span>
                      <span className="art-remote-phone-ws-info">
                        <b>{ws.name}</b>
                        <small>{ws.path}</small>
                      </span>
                      {selected ? (
                        <Check size={15} className="art-remote-gold-ico" aria-hidden />
                      ) : null}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* 4-Tab Chamfered Thumb Nav */}
          <nav
            className="art-remote-phone-nav"
            aria-label={t('artoria.remote.preview.bottomNav', '移动指挥舱导航')}
            data-tab-idx={tabIndex}
          >
            <i aria-hidden />
            <button
              type="button"
              aria-pressed={activeTab === 'chat'}
              onClick={() => setActiveTab('chat')}
            >
              <span aria-hidden>💬</span>
              {t('artoria.mobileDeck.tabChat', '对话')}
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'duty'}
              onClick={() => setActiveTab('duty')}
            >
              <span aria-hidden>🌟</span>
              {t('artoria.mobileDeck.tabDuty', '值班室')}
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'terminal'}
              onClick={() => setActiveTab('terminal')}
            >
              <span aria-hidden>⌨️</span>
              {t('artoria.mobileDeck.tabTerminal', '终端')}
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'workspaces'}
              onClick={() => setActiveTab('workspaces')}
            >
              <span aria-hidden>🗂️</span>
              {t('artoria.mobileDeck.tabWorkspaces', '工作区')}
            </button>
          </nav>
        </div>
      </div>
    </div>
  )
}
