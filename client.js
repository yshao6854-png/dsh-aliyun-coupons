/* Aliyun cash-coupon balance page: a right-sidebar tab.
 * The Host half (index.js) exposes /plugins/<pkg>/config and /query, which this
 * Client half calls. The AccessKey Secret never enters the browser: it stays in
 * the Host credential record. */
window.__ModuleLoader__.load({
  id: 'dsh-aliyun-coupons',
  factory(require) {
    const React = require('react');
    const { useState, useEffect, useRef, useCallback, Fragment } = React;
    const h = React.createElement;

    const PKG = 'dsh-aliyun-coupons';
    const KIND = 'aliyun-coupons';
    const ID = PKG + '/coupons';
    const CONFIG_URL = '/plugins/' + PKG + '/config';
    const QUERY_URL = '/plugins/' + PKG + '/query';

    const CSS = [
      '.acc_root{display:flex;flex-direction:column;gap:12px;padding:16px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5;height:100%;min-height:0;overflow:auto}',
      '.acc_root *{box-sizing:border-box}',
      '.acc_title{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:640;color:var(--dsw-alias-label-primary)}',
      '.acc_title svg{color:var(--dsw-alias-state-business-primary);flex:none}',
      '.acc_card{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:color-mix(in srgb, var(--dsw-alias-bg-base) 60%, transparent);padding:12px;display:flex;flex-direction:column;gap:10px}',
      '.acc_field{display:flex;flex-direction:column;gap:4px}',
      '.acc_label{font-size:11.5px;color:var(--dsw-alias-label-secondary)}',
      '.acc_input{width:100%;border:1px solid var(--dsw-alias-border-l2);border-radius:7px;background:transparent;color:var(--dsw-alias-label-primary);padding:7px 9px;font:inherit;font-size:12.5px}',
      '.acc_input::placeholder{color:var(--dsw-alias-label-tertiary)}',
      '.acc_input:focus{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.acc_actions{display:flex;gap:8px;flex-wrap:wrap}',
      '.acc_btn{border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;font-weight:600;padding:6px 14px;cursor:pointer}',
      '.acc_btn:hover:not(:disabled){border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-state-business-primary)}',
      '.acc_btn_primary{border-color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, transparent);color:var(--dsw-alias-state-business-primary)}',
      '.acc_btn:disabled{opacity:.5;cursor:not-allowed}',
      '.acc_hint{font-size:11.5px;color:var(--dsw-alias-label-tertiary)}',
      '.acc_error{font-size:12px;color:var(--dsw-alias-state-error-primary)}',
      '.acc_total{display:flex;justify-content:space-between;align-items:baseline;padding:12px;border:1px solid var(--dsw-alias-state-business-primary);border-radius:10px;background:color-mix(in srgb, var(--dsw-alias-state-business-primary) 8%, transparent)}',
      '.acc_total_amount{font-size:20px;font-weight:700;color:var(--dsw-alias-state-business-primary);font-variant-numeric:tabular-nums}',
      '.acc_row{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}',
      '.acc_row_head{display:flex;justify-content:space-between;gap:8px;align-items:baseline}',
      '.acc_row_balance{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary)}',
      '.acc_row_face{font-size:11.5px;color:var(--dsw-alias-label-tertiary)}',
      '.acc_row_meta{font-size:11.5px;color:var(--dsw-alias-label-secondary);display:flex;flex-direction:column;gap:2px}',
      '.acc_badge{font-size:10.5px;font-weight:600;border-radius:999px;padding:1px 8px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.acc_badge_available{color:var(--dsw-alias-state-business-primary);border-color:var(--dsw-alias-state-business-primary)}',
      '.acc_empty{color:var(--dsw-alias-label-tertiary);font-size:12.5px;padding:20px 0;text-align:center}',
    ].join('\n');

    function CouponIcon(props) {
      const size = props.size || 16;
      return h('svg', {
        width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
        'aria-hidden': true, className: props.className,
      },
        h('rect', { x: 2, y: 3, width: 12, height: 10, rx: 2, stroke: 'currentColor' }),
        h('path', { d: 'M2 6.2h1.8M2 9.8h1.8', stroke: 'currentColor', strokeLinecap: 'round' }),
        h('path', { d: 'M12.2 6.2H14M12.2 9.8H14', stroke: 'currentColor', strokeLinecap: 'round' }),
        h('path', { d: 'M8 3.4v9.2', stroke: 'currentColor', strokeDasharray: '1.7 1.7', strokeLinecap: 'round' }),
      );
    }

    function formatMoney(value) {
      const n = Number(value);
      return Number.isFinite(n) ? n.toFixed(2) : String(value == null ? '0' : value);
    }

    function formatTime(value) {
      if (!value) return '—';
      const d = new Date(value);
      if (Number.isNaN(d.getTime())) return String(value);
      return d.toLocaleString('zh-CN', { hour12: false });
    }

    function statusLabel(status) {
      if (status === 'Available') return '可用';
      if (status === 'Expired') return '已过期';
      if (status === 'Cancelled') return '已作废';
      return status || '—';
    }

    function CouponPanel() {
      const [accessKeyId, setAccessKeyId] = useState('');
      const [accessKeySecret, setAccessKeySecret] = useState('');
      const [configured, setConfigured] = useState(false);
      const [loading, setLoading] = useState(false);
      const [saving, setSaving] = useState(false);
      const [error, setError] = useState('');
      const [result, setResult] = useState(null);
      const mounted = useRef(true);

      useEffect(() => {
        mounted.current = true;
        fetch(CONFIG_URL, { cache: 'no-store' })
          .then((r) => r.json())
          .then((data) => {
            if (!mounted.current) return;
            setConfigured(Boolean(data.configured));
            if (data.accessKeyId) setAccessKeyId(data.accessKeyId);
          })
          .catch(() => {});
        return () => { mounted.current = false; };
      }, []);

      const doSave = useCallback(() => {
        setSaving(true);
        setError('');
        fetch(CONFIG_URL, {
          method: 'POST', cache: 'no-store',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ accessKeyId, accessKeySecret }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (!mounted.current) return;
            setSaving(false);
            if (data.ok) { setConfigured(Boolean(data.configured)); setAccessKeySecret(''); }
            else setError(data.error || '保存失败');
          })
          .catch((e) => { if (mounted.current) { setSaving(false); setError(String((e && e.message) || e)); } });
      }, [accessKeyId, accessKeySecret]);

      const doRefresh = useCallback(() => {
        setLoading(true);
        setError('');
        setResult(null);
        const body = accessKeySecret.trim() !== '' ? { accessKeyId, accessKeySecret } : {};
        fetch(QUERY_URL, {
          method: 'POST', cache: 'no-store',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
          .then((r) => r.json())
          .then((data) => {
            if (!mounted.current) return;
            setLoading(false);
            if (data.error) { setError(data.error); return; }
            setResult(data);
          })
          .catch((e) => { if (mounted.current) { setLoading(false); setError(String((e && e.message) || e)); } });
      }, [accessKeyId, accessKeySecret]);

      const children = [
        h('div', { className: 'acc_title' }, h(CouponIcon, { size: 18 }), '阿里云代金券余额'),
        h('div', { className: 'acc_card' },
          h('div', { className: 'acc_field' },
            h('span', { className: 'acc_label' }, 'AccessKey ID'),
            h('input', {
              className: 'acc_input', value: accessKeyId, placeholder: 'LTAI…',
              spellCheck: false, autoComplete: 'off',
              onChange: (e) => setAccessKeyId(e.target.value),
            }),
          ),
          h('div', { className: 'acc_field' },
            h('span', { className: 'acc_label' }, 'AccessKey Secret' + (configured ? '（已保存，留空则沿用已保存值）' : '')),
            h('input', {
              className: 'acc_input', type: 'password', value: accessKeySecret, placeholder: '••••••',
              spellCheck: false, autoComplete: 'new-password',
              onChange: (e) => setAccessKeySecret(e.target.value),
            }),
          ),
          configured && !accessKeySecret
            ? h('div', { className: 'acc_hint' }, '已配置 AccessKey，Secret 不会回显；点“刷新”直接查询，如需更换请重新填写并保存。')
            : null,
          h('div', { className: 'acc_actions' },
            h('button', { className: 'acc_btn acc_btn_primary', type: 'button', disabled: saving || loading, onClick: doSave }, saving ? '保存中…' : '保存'),
            h('button', { className: 'acc_btn', type: 'button', disabled: loading || saving, onClick: doRefresh }, loading ? '查询中…' : '刷新'),
          ),
          error ? h('div', { className: 'acc_error' }, error) : null,
        ),
      ];

      if (result) {
        const rows = [];
        if (result.coupons && result.coupons.length > 0) {
          for (const c of result.coupons) {
            rows.push(h('div', { className: 'acc_row', key: c.id || c.no },
              h('div', { className: 'acc_row_head' },
                h('span', { className: 'acc_row_balance' }, '¥ ' + formatMoney(c.balance)),
                h('span', { className: 'acc_badge' + (c.status === 'Available' ? ' acc_badge_available' : '') }, statusLabel(c.status)),
              ),
              h('div', { className: 'acc_row_face' }, '面额 ¥' + formatMoney(c.nominalValue) + (c.no ? ' · ' + c.no : '')),
              h('div', { className: 'acc_row_meta' },
                h('span', null, '生效：' + formatTime(c.effectiveTime)),
                h('span', null, '失效：' + formatTime(c.expiryTime)),
              ),
            ));
          }
        } else {
          rows.push(h('div', { className: 'acc_empty' }, '暂无代金券'));
        }
        children.push(
          h('div', { className: 'acc_total' },
            h('span', null, '合计可用余额'),
            h('span', { className: 'acc_total_amount' }, '¥ ' + formatMoney(result.total)),
          ),
        );
        children.push.apply(children, rows);
      }

      return h('div', { className: 'acc_root' }, children);
    }

    function CouponTitle() {
      return h(Fragment, null, h(CouponIcon, { size: 14 }), ' 阿里云代金券');
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.effect(() => {
          const tag = document.createElement('style');
          tag.dataset.plugin = PKG;
          tag.textContent = CSS;
          document.head.appendChild(tag);
          return () => { if (tag.parentNode) tag.parentNode.removeChild(tag); };
        }, PKG + ': styles');

        ctx.inject(['sidebarRight', 'sidebarRightTabs'], (native) => {
          native.effect(() => native.sidebarRightTabs.register({
            id: ID,
            kind: KIND,
            title: () => '阿里云代金券',
            guide: [{
              id: 'coupons', order: 100,
              title: () => '阿里云代金券',
              description: () => '查询代金券面额、余额与有效期',
              icon: CouponIcon,
            }],
          }), PKG + ': tab type');

          native.slots.inject('sidebar.right.pane.tab', () => native.slots.register({
            name: 'sidebar.right.pane.tab', key: ID,
          }, CouponPanel));

          native.slots.inject('sidebar.right.pane.tab.title', () => native.slots.register({
            name: 'sidebar.right.pane.tab.title', key: ID,
          }, CouponTitle));

          native.effect(() => () => {
            let openTabs = [];
            try { openTabs = native.sidebarRight.openTabs.getSnapshot(); } catch (e) {}
            for (const tab of openTabs) {
              if (tab.kind === KIND) {
                try { native.sidebarRight.closeIn(tab.sessionId, tab.tabId); } catch (e) {}
              }
            }
          }, PKG + ': teardown');
        });
      },
    };
  },
});
