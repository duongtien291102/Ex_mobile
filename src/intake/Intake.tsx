import { useEffect } from 'react';
import { useState } from 'react';
import { requestJson } from '../api/client';
import { useIntake } from './useIntake';
import { Btn, Input, Note, Page, Panel, Picker, Row, Title } from './controls';
import { fmt, labels, numbers, numeric } from './model';
import type { Asset, Field, Fields, Line, Start } from './model';

const kinds = { A: 'Tin nhắn', B: 'Excel', C: 'Ảnh' } as const;
const states: Record<string, string> = { draft: 'Nháp', approved: 'Đã duyệt', needs_fix: 'Cần sửa' };
const fieldKeys = Object.keys(labels) as Field[];
const outcomeText: Record<string, string> = {
  added: 'Đã thêm',
  supplemented: 'Đã bổ sung',
  duplicate: 'Trùng nguồn',
  conflict: 'Có mâu thuẫn',
  repeated: 'Đã giữ riêng',
  replayed: 'Đã nhận trước đó',
  updated: 'Đã cập nhật',
};
const display = (value: unknown) => (value == null || value === '' ? '—' : String(value));
function LinePanel({
  line,
  disabled,
  save,
  exclude,
  editing,
}: {
  editing: (v: string) => void;
  exclude: (value: boolean) => void;
  line: Line;
  disabled: boolean;
  save: (id: string, fields: Fields, confirmed?: boolean) => void;
}) {
  const [open, setOpen] = useState(false),
    [field, setField] = useState<Field | null>(null),
    [raw, setRaw] = useState(''),
    [error, setError] = useState('');
  function edit(k: Field, v: unknown) {
    editing(line.id);
    setField(k);
    setRaw(v == null ? '' : String(v));
    setError('');
  }
  function apply() {
    if (!field) return;
    if (field === 'quantity' && raw.trim() && Number(raw.replace(',', '.')) <= 0) {
      setError('Số lượng phải lớn hơn 0 hoặc để trống.');
      return;
    }
    try {
      const v = numbers.has(field)
        ? raw.trim()
          ? numeric(raw, field === 'vat_rate' ? 100 : Infinity)
          : null
        : raw.trim();
      save(line.id, { [field]: v });
      // Keep the editor mounted until the server returns a new version.
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Panel>
      <Title>{display(line.fields.name)}</Title>
      <Note>
        {display(line.fields.quantity)} {line.fields.unit} · Giá bán {display(line.fields.unit_price)} · VAT{' '}
        {line.fields.vat_rate == null ? 'mặc định' : String(line.fields.vat_rate) + '%'}
      </Note>
      {!!line.price_difference && (
        <Note>
          Giá nguồn {display(line.fields.source_unit_price)} đ, chênh {fmt(line.price_difference)} đ so với
          giá bán.
        </Note>
      )}
      {!line.excluded && !line.confirmed && (!!line.price_difference || line.pricing_pending) && (
        <Note>Cần xác nhận giá bán và quy cách trước khi duyệt.</Note>
      )}
      {Object.keys(line.invalid_fields ?? {}).length > 0 && (
        <Note>
          Cần kiểm tra:{' '}
          {Object.entries(line.invalid_fields ?? {})
            .map(([k, msg]) => `${labels[k as Field] ?? k}: ${msg}`)
            .join(' · ')}
        </Note>
      )}
      {line.missing.length > 0 && (
        <Note>
          Thiếu:{' '}
          {line.missing
            .map((k) =>
              k === 'quantity'
                ? 'Chưa nhập số lượng'
                : k === 'identity'
                  ? 'Nhiều dòng cùng mã hoặc tên'
                  : (labels[k as Field] ?? k),
            )
            .join(', ')}
        </Note>
      )}
      {Object.keys(line.conflicts).length > 0 && (
        <Note>
          Mâu thuẫn:{' '}
          {Object.keys(line.conflicts)
            .map((k) => (k === 'identity' ? 'Nhiều dòng cùng mã hoặc tên' : (labels[k as Field] ?? k)))
            .join(', ')}
        </Note>
      )}
      <Btn disabled={!!field} click={() => setOpen(!open)}>
        {open ? 'Thu gọn' : 'Nguồn gốc và chỉnh sửa'}
      </Btn>
      {open && (
        <Btn disabled={disabled || !!field} click={() => exclude(!line.excluded)}>
          {line.excluded ? 'Đưa dòng trở lại báo giá' : 'Xác nhận trùng và bỏ khỏi tổng'}
        </Btn>
      )}
      {line.excluded && <Note>Dòng đã loại khỏi tổng, bằng chứng nguồn vẫn được giữ.</Note>}
      {open &&
        fieldKeys.map((k) => (
          <Panel key={k}>
            <Note>
              {labels[k]} · {display(line.fields[k])}
              {line.manual_override_fields?.includes(k) ? ' · Đã chốt tay' : ''}
            </Note>
            {(line.provenance[k] ?? []).map((p, i) => (
              <Row key={i}>
                <Note>
                  {kinds[p.kind as keyof typeof kinds] ?? p.kind} {p.sheet}{' '}
                  {p.cell ?? p.row ?? p.recognition_index} · {display(p.value)}
                  {p.raw_value != null && p.raw_value !== String(p.value) ? ` (gốc: "${p.raw_value}")` : ''}
                  {p.status === 'zero_source' ? ' · Nguồn ghi 0 — cần kiểm tra' : ''}
                  {p.status === 'legacy_null_placeholder' ? ' · Trống dữ liệu cũ' : ''} · lô {p.batch_id?.slice(0, 8)}
                </Note>
                {!!p.raw_text && <Note>{p.raw_text}</Note>}
                {Object.hasOwn(line.conflicts, k) && (
                  <Btn disabled={disabled} click={() => edit(k, p.value)}>
                    Chọn giá trị này
                  </Btn>
                )}
              </Row>
            ))}
            {Object.hasOwn(line.conflicts, k) && line.manual_override_fields?.includes(k) && (
              <Btn disabled={disabled} click={() => edit(k, line.fields[k])}>
                Giữ giá trị đã chốt
              </Btn>
            )}
            <Btn disabled={disabled} click={() => edit(k, line.fields[k])}>
              Sửa {labels[k].toLowerCase()}
            </Btn>
            {field === k && (
              <>
                <Input label={labels[k]} value={raw} change={setRaw} />
                <Row>
                  <Note>
                    Đã lưu {display(line.fields[k])} → đề xuất {raw || 'trống'}
                  </Note>
                  <Btn disabled={disabled} click={apply}>
                    Lưu trường
                  </Btn>
                  <Btn
                    click={() => {
                      editing('');
                      setField(null);
                    }}
                  >
                    Hủy
                  </Btn>
                </Row>
              </>
            )}
          </Panel>
        ))}
      {open && (
        <Btn
          disabled={
            disabled ||
            !!field ||
            line.confirmed ||
            !!line.missing.length ||
            Object.keys(line.conflicts).some((k) => k !== 'identity')
          }
          click={() => save(line.id, {}, true)}
        >
          {line.confirmed
            ? 'Đã xác nhận'
            : line.conflicts.identity
              ? 'Xác nhận giữ dòng riêng'
              : 'Xác nhận quy cách và giá bán'}
        </Btn>
      )}
      {!!error && <Note>{error}</Note>}
    </Panel>
  );
}

export function Intake({
  userId = 0,
  onDirty,
  initial,
  onSaved,
  onClassic,
  isAdmin,
}: {
  userId?: number;
  onDirty?: (dirty: boolean) => void;
  initial: Start | null;
  onSaved: (s: Start) => void;
  onClassic: () => void;
  isAdmin: boolean;
}) {
  const { draft, busy, error, legacy, retryable, send, reload, unknown, acknowledge, reconcilePending } = useIntake(
    initial,
    onSaved,
    userId,
  );
  const [accSuggestions, setAccSuggestions] = useState<{
    version: number;
    suggestions: { suggestion_id: string; run_id: string; item: { name: string; unit: string; quantity: number; unit_price: number; note?: string; sheet_name: string } }[];
  }>();
  const [accError, setAccError] = useState('');
  async function loadAccessories() {
    if (!id) return;
    setAccError('');
    try {
      const res = await requestJson<typeof accSuggestions>('/api/quote-intake/' + id + '/accessories');
      setAccSuggestions(res);
    } catch (e) {
      setAccError(e instanceof Error ? e.message : 'Không tải được đề xuất phụ kiện.');
    }
  }
  const [kind, setKind] = useState<keyof typeof kinds>('A'),
    [message, setMessage] = useState(''),
    [asset, setAsset] = useState<Asset | null>(null);
  const [customer, setCustomer] = useState(''),
    [contact, setContact] = useState('');
  const [title, setTitle] = useState('Báo giá mới'),
    [discount, setDiscount] = useState('0'),
    [vat, setVat] = useState('10'),
    [sheet, setSheet] = useState(''),
    [manual, setManual] = useState(''),
    [local, setLocal] = useState('');
  const [repeat, setRepeat] = useState(false);
  const [mapTo, setMapTo] = useState(''),
    [sourceIndex, setSourceIndex] = useState('1');
  const id = draft?.quote_id ?? initial?.id,
    version = draft?.version ?? initial?.version;
  const [editing, setEditing] = useState('');
  useEffect(() => setEditing(''), [version]);
  const disabled = !!unknown || busy || retryable || !!(draft?.review_status === 'approved' && !isAdmin);
  function create() {
    try {
      setLocal('');
      void send({
        method: 'POST',
        path: '/drafts',
        body: {
          title,
          customer_name: customer.trim(),
          customer_contact: contact.trim(),
          discount_percent: numeric(discount, 100),
          vat_percent: numeric(vat, 100),
        },
      });
    } catch (e) {
      setLocal((e as Error).message);
    }
  }
  function source() {
    const body = new FormData();
    body.append('kind', kind);
    body.append('expected_version', String(version));
    if (sheet.trim()) body.append('target_sheet', sheet.trim());
    if (kind === 'A') body.append('message', message);
    else if (asset) body.append('files', asset.file);
    if (mapTo && !repeat) {
      const i = Number(sourceIndex);
      if (!Number.isInteger(i) || i < 1) {
        setLocal('Số thứ tự dòng nguồn phải là số nguyên dương.');
        return;
      }
      body.append('line_map', JSON.stringify({ [i]: mapTo }));
    }
    setLocal('');
    if (repeat) body.append('repeat', 'true');
    void send({ method: 'POST', path: '/' + id + '/sources', body }).then((ok) => {
      if (ok) {
        setMapTo('');
        setRepeat(false);
        setSourceDirty(false);
      }
    });
  }
  function save(lineId: string, fields: Fields, confirmed?: boolean) {
    return send({
      method: 'PATCH',
      path: '/' + id + '/lines/' + encodeURIComponent(lineId),
      body: { fields, expected_version: version, ...(confirmed ? { confirmed: true } : {}) },
    });
  }
  const [sourceDirty, setSourceDirty] = useState(false);
  useEffect(() => {
    onDirty?.(
      !!(
        editing ||
        busy ||
        retryable ||
        sourceDirty ||
        manual ||
        (!id && (customer || contact || title !== 'Báo giá mới' || discount !== '0' || vat !== '10'))
      ),
    );
  }, [editing, busy, retryable, sourceDirty, manual, id, customer, contact, title, discount, vat, onDirty]);
  const active = draft?.lines.filter((l) => !l.excluded) ?? [];
  const missing = active.reduce((n, l) => n + l.missing.length, 0);
  const conflicts = active.reduce((n, l) => n + Object.keys(l.conflicts).length, 0);
  const noPrice = active.filter((l) => !l.fields.unit_price).length;
  const pendingPrice = active.filter((l) => !l.confirmed && (l.pricing_pending || l.price_difference)).length;
  return (
    <Page>
      {!!unknown && (
        <Panel>
          <Note>
            Lần gửi trước cho báo giá {unknown} chưa rõ kết quả. Kiểm tra Lịch sử và phiên bản đã lưu trước
            khi tiếp tục.
          </Note>
          <Row>
            <Btn click={() => void reconcilePending()}>Tự đối soát operation_id</Btn>
            <Btn click={() => void acknowledge()}>Tôi đã đối chiếu lịch sử</Btn>
          </Row>
        </Panel>
      )}
      <Title>{id ? 'Báo giá #' + id : 'Tạo báo giá'}</Title>
      {!id && (
        <Panel>
          <Input label="Tên báo giá" value={title} change={setTitle} />
          <Row>
            <Input label="Khách hàng" value={customer} change={setCustomer} />
            <Input label="Liên hệ" value={contact} change={setContact} />
          </Row>
          <Row>
            <Input label="Chiết khấu (%)" value={discount} change={setDiscount} />
            <Input label="VAT mặc định (%)" value={vat} change={setVat} />
          </Row>
          <Btn disabled={disabled || !title.trim()} click={create}>
            Tạo nháp
          </Btn>
          <Btn disabled={busy || retryable} click={onClassic}>
            Lập báo giá một nguồn
          </Btn>
        </Panel>
      )}
      {id && (
        <Row>
          <Note>
            Phiên bản {version} · {states[draft?.review_status ?? 'draft'] ?? draft?.review_status}
          </Note>
          <Btn disabled={busy || retryable || !!editing} click={() => void reload()}>
            Làm mới
          </Btn>
          {legacy && <Note>Chọn nguồn đầu tiên để bổ sung vào bản đã lưu.</Note>}
        </Row>
      )}
      {(draft || legacy) && (
        <Panel>
          <Title>Thêm nguồn</Title>
          <Row>
            {(Object.keys(kinds) as (keyof typeof kinds)[]).map((k) => (
              <Btn
                key={k}
                disabled={disabled || kind === k}
                click={() => {
                  setKind(k);
                  setAsset(null);
                  setMapTo('');
                  setRepeat(false);
                }}
              >
                {kinds[k]}
              </Btn>
            ))}
          </Row>
          {kind === 'A' ? (
            <Input
              multi
              label="Nội dung tin nhắn"
              value={message}
              change={(v) => {
                setSourceDirty(!!v);
                setMessage(v);
                setRepeat(false);
              }}
            />
          ) : (
            <>
              <Picker
                kind={kind}
                pick={(f) => {
                  setSourceDirty(true);
                  setAsset(f);
                  setRepeat(false);
                }}
              />
              {asset && <Note>{asset.name}</Note>}
            </>
          )}
          <Input label="Sheet nhận (tùy chọn)" value={sheet} change={setSheet} />
          <Row>
            <Btn disabled={disabled || !!editing || (kind === 'A' ? !message.trim() : !asset)} click={source}>
              {repeat ? 'Xác nhận thêm dòng riêng' : 'Bổ sung nguồn'}
            </Btn>
            <Btn
              disabled={disabled}
              click={() => {
                setRepeat(!repeat);
                setMapTo('');
              }}
            >
              {repeat ? 'Hủy đặt lặp' : 'Đây là lần đặt riêng'}
            </Btn>
          </Row>
          <Note>
            {mapTo
              ? 'Dòng đích: ' + display(draft?.lines.find((line) => line.id === mapTo)?.fields.name)
              : 'Ghép theo mã hoặc tên khớp chính xác.'}
          </Note>
          {mapTo && (
            <>
              <Input label="Số thứ tự dòng trong nguồn mới" value={sourceIndex} change={setSourceIndex} />
              <Btn click={() => setMapTo('')}>Bỏ chọn dòng đích</Btn>
            </>
          )}
          {repeat && <Note>Các dòng từ lần đặt này sẽ được giữ riêng.</Note>}
        </Panel>
      )}
      {draft && (
        <>
          <Panel>
            <Row>
              <Input label="Tên dòng nhập tay" value={manual} change={setManual} />
              <Btn
                disabled={disabled || !!editing || !manual.trim()}
                click={() =>
                  void send({
                    method: 'POST',
                    path: '/' + id + '/lines',
                    body: {
                      expected_version: version,
                      fields: { name: manual.trim() },
                      ...(sheet ? { target_sheet: sheet } : {}),
                    },
                  }).then((ok) => {
                    if (ok) setManual('');
                  })
                }
              >
                Thêm dòng thủ công
              </Btn>
            </Row>
            <Note>
              {draft.batches.length} lô · {active.length} dòng · {missing} trường thiếu · {conflicts} mâu
              thuẫn · {noPrice} dòng chưa có giá
            </Note>
            {draft.outcome != null && (
              <Note>
                {typeof draft.outcome === 'string'
                  ? (outcomeText[draft.outcome] ?? draft.outcome)
                  : Object.entries(draft.outcome)
                      .filter(([k, n]) => k in outcomeText && !!n)
                      .map(([k, n]) => (outcomeText[k] ?? k) + ' ' + (n === true ? '' : display(n)))
                      .join(' · ')}
              </Note>
            )}
          </Panel>
          {draft.ready_for_review === false && <Note>Máy chủ chưa cho phép duyệt phiên bản này.</Note>}
          {!!(missing || conflicts || pendingPrice || !active.length) && (
            <Note>
              Trước khi duyệt: {!active.length ? 'thêm vật tư. ' : ''}
              {missing ? 'bổ sung trường thiếu. ' : ''}
              {conflicts ? 'xử lý mâu thuẫn. ' : ''}
              {pendingPrice ? 'xác nhận giá ' + pendingPrice + ' dòng.' : ''}
            </Note>
          )}
          {draft.batches.map((b) => (
            <Note key={b.id}>
              {kinds[b.kind as keyof typeof kinds] ?? b.kind} · {b.filename || b.id.slice(0, 8)}
              {b.warnings?.length ? ' · ' + b.warnings.join(' · ') : ''}
            </Note>
          ))}
          {draft.lines.map((line) => (
            <Panel key={line.id}>
              <Btn
                disabled={disabled}
                click={() => {
                  setMapTo(line.id);
                  setRepeat(false);
                }}
              >
                Ghép dòng nguồn vào {display(line.fields.name)}
              </Btn>
              <LinePanel
                key={line.id + ':' + version}
                line={line}
                editing={setEditing}
                disabled={disabled || (!!editing && editing !== line.id)}
                save={save}
                exclude={(excluded) =>
                  void send({
                    method: 'PATCH',
                    path: '/' + id + '/lines/' + encodeURIComponent(line.id),
                    body: { fields: {}, excluded, expected_version: version },
                  })
                }
              />
            </Panel>
          ))}
          {active.length > 0 && (
            <Panel>
              <Row>
                <Title>Phụ kiện đề xuất</Title>
                <Btn disabled={disabled} click={() => void loadAccessories()}>Xem đề xuất</Btn>
              </Row>
              {!!accError && <Note>{accError}</Note>}
              {accSuggestions &&
                (accSuggestions.version !== draft.version ? (
                  <Note>Đề xuất đã lỗi thời. Vui lòng tải lại sau khi sửa tuyến/số lượng.</Note>
                ) : accSuggestions.suggestions.length === 0 ? (
                  <Note>Không còn đề xuất phụ kiện chưa xử lý.</Note>
                ) : (
                  accSuggestions.suggestions.map((s) => (
                    <Panel key={s.suggestion_id}>
                      <Note>
                        {s.item.name} · {s.item.quantity} {s.item.unit} · {fmt(s.item.unit_price)} đ/{s.item.unit}
                      </Note>
                      {!!s.item.note && <Note>{s.item.note}</Note>}
                      <Row>
                        <Btn
                          disabled={disabled}
                          click={() =>
                            void send({
                              method: 'POST',
                              path: '/' + id + '/accessories',
                              body: { expected_version: version, suggestion_id: s.suggestion_id, accept: true },
                            }).then((ok) => {
                              if (ok) setAccSuggestions(undefined);
                            })
                          }
                        >
                          Chấp nhận
                        </Btn>
                        <Btn
                          disabled={disabled}
                          click={() =>
                            void send({
                              method: 'POST',
                              path: '/' + id + '/accessories',
                              body: { expected_version: version, suggestion_id: s.suggestion_id, accept: false },
                            }).then((ok) => {
                              if (ok) setAccSuggestions(undefined);
                            })
                          }
                        >
                          Từ chối
                        </Btn>
                      </Row>
                    </Panel>
                  ))
                ))}
            </Panel>
          )}
          {!unknown && !editing && !busy && !error && draft.summary && (() => {
            const omittedCount = draft.omitted_lines?.length ?? active.filter((l) => l.ready === false).length;
            const partial = !active.length || draft.summary_complete === false || omittedCount > 0;
            return (
              <Panel>
                <Title>
                  {partial ? 'Tạm tính' : 'Tổng hợp'} {active.length - omittedCount}/{active.length} dòng
                </Title>
                {partial && (
                  <Note>Chưa đủ dữ liệu để chốt tổng. Các dòng đang chờ không được cộng vào số tiền bên dưới.</Note>
                )}
                <Note>Trước chiết khấu {fmt(draft.summary.subtotal)} đ</Note>
                <Note>Giảm giá {fmt(draft.summary.discount_amount)} đ</Note>
                {draft.summary.tax_groups.map((g) => (
                  <Note key={g.rate}>
                    VAT {g.rate}% · {fmt(g.amount)} đ
                  </Note>
                ))}
                <Title>{partial ? 'Tạm tính' : 'Tổng thanh toán'} {fmt(draft.summary.total_amount)} đ</Title>
                {!partial && <Note>Duyệt và tải phiên bản đã lưu trong Lịch sử.</Note>}
              </Panel>
            );
          })()}
        </>
      )}
      {busy && <Note>Đang cập nhật…</Note>}
      {(local || error) && <Note>{error || local}</Note>}
      {retryable && (
        <Btn disabled={busy} click={() => void send(null)}>
          Gửi lại thao tác trước
        </Btn>
      )}
    </Page>
  );
}
