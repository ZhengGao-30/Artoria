import type React from 'react'
import { Check, RefreshCw, Shield } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { PairingNetworkInterface } from '../../../../shared/remote-runtime/pairing/pairing-address-auto-selection'
import { WindowsFirewallNotice } from './WindowsFirewallNotice'

type ModeStripProps = {
  interfaces: readonly PairingNetworkInterface[]
  selectedAddress: string
  onSelectAddress: (address: string) => void
  refreshingInterfaces: boolean
  onRefreshInterfaces: () => void
  /** What opening the port means, with its button. */
  consent: React.ReactNode
}

function ModeStripHeading({
  title,
  description,
  refreshing,
  onRefresh
}: {
  title: string
  description: string
  refreshing: boolean
  onRefresh: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="art-remote-mode-strip-main">
      <div className="art-remote-mode-strip-info">
        <b>{title}</b>
        <small>{description}</small>
      </div>
      <button
        type="button"
        className="art-remote-btn is-sm"
        disabled={refreshing}
        onClick={onRefresh}
      >
        <RefreshCw size={12} className={refreshing ? 'animate-spin' : undefined} aria-hidden />
        {t('artoria.remote.refreshNics', '刷新网卡')}
      </button>
    </div>
  )
}

function InterfaceChips({
  interfaces,
  selectedAddress,
  onSelectAddress,
  tailscale = false
}: Pick<ModeStripProps, 'interfaces' | 'selectedAddress' | 'onSelectAddress'> & {
  tailscale?: boolean
}): React.JSX.Element {
  return (
    <div className="art-remote-chip-list">
      {interfaces.map((iface) => {
        const active = iface.address === selectedAddress
        return (
          <button
            key={`${iface.name}:${iface.address}`}
            type="button"
            aria-pressed={active}
            className={tailscale ? 'art-remote-nic-chip is-tailscale' : 'art-remote-nic-chip'}
            onClick={() => onSelectAddress(iface.address)}
          >
            {tailscale ? <Shield size={12} aria-hidden /> : null}
            <span>{iface.name}</span>
            <code>{iface.address}</code>
            {active ? <Check size={12} aria-hidden /> : null}
          </button>
        )
      })}
    </div>
  )
}

export function ArtoriaLanModeStrip({
  interfaces,
  selectedAddress,
  onSelectAddress,
  refreshingInterfaces,
  onRefreshInterfaces,
  consent,
  pairingReady
}: ModeStripProps & { pairingReady: boolean }): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="art-remote-panel art-remote-mode-strip">
      <ModeStripHeading
        title={t('artoria.remote.lanHeading', '选择局域网网卡 (Wi‑Fi / 以太网)')}
        description={t(
          'artoria.remote.lanDesc',
          '手机与电脑处于同一局域网时延迟最低（约 2~5 ms），无需经过任何外网节点。'
        )}
        refreshing={refreshingInterfaces}
        onRefresh={onRefreshInterfaces}
      />
      {interfaces.length > 0 ? (
        <InterfaceChips
          interfaces={interfaces}
          selectedAddress={selectedAddress}
          onSelectAddress={onSelectAddress}
        />
      ) : (
        <div className="art-remote-empty-inline">
          {t('artoria.remote.noLanInterfaces', '未检测到可用局域网网卡，请检查 Wi‑Fi 或网络连接。')}
        </div>
      )}
      {consent}
      <WindowsFirewallNotice
        pairingReady={pairingReady}
        address={selectedAddress || undefined}
        className="art-remote-firewall-box"
      />
    </div>
  )
}

export function ArtoriaTailscaleModeStrip({
  interfaces,
  selectedAddress,
  onSelectAddress,
  refreshingInterfaces,
  onRefreshInterfaces,
  consent,
  customAddressDraft,
  onCustomAddressDraftChange,
  onApplyCustomAddress
}: ModeStripProps & {
  customAddressDraft: string
  onCustomAddressDraftChange: (value: string) => void
  onApplyCustomAddress: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="art-remote-panel art-remote-mode-strip">
      <ModeStripHeading
        title={t('artoria.remote.tailscaleHeading', 'Tailscale 组网地址或自定义反向代理域名')}
        description={t(
          'artoria.remote.tailscaleDesc',
          '自动识别 100.x.y.z / WireGuard 虚拟网卡，也支持填入自定义 HTTPS 域名或公网 IP。'
        )}
        refreshing={refreshingInterfaces}
        onRefresh={onRefreshInterfaces}
      />
      {interfaces.length > 0 ? (
        <InterfaceChips
          interfaces={interfaces}
          selectedAddress={selectedAddress}
          onSelectAddress={onSelectAddress}
          tailscale
        />
      ) : null}
      <form
        className="art-remote-custom-form"
        onSubmit={(event) => {
          event.preventDefault()
          onApplyCustomAddress()
        }}
      >
        <input
          type="text"
          className="art-remote-input"
          value={customAddressDraft}
          onChange={(event) => onCustomAddressDraftChange(event.target.value)}
          placeholder={t(
            'artoria.remote.customDomainPlaceholder',
            '输入 https://artoria.example.com 或 100.x.y.z…'
          )}
          aria-label={t('artoria.remote.customDomainLabel', '自定义域名或组网 IP')}
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="art-remote-btn">
          {t('artoria.remote.useAddressBtn', 'Use this address')}
        </button>
      </form>
      {selectedAddress ? (
        <div className="art-remote-empty-inline">
          {t('artoria.remote.linkAddress', 'The link will use {{address}}', {
            address: selectedAddress
          })}
        </div>
      ) : null}
      {consent}
    </div>
  )
}
