-- Konfirmasi order manual hanya untuk admin dan hanya untuk order gagal karena saldo Drip admin kurang.
create or replace function public.konfirmasi_pesanan_manual(
  p_order_id text,
  p_catatan text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_note text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin is true
  ) then
    raise exception 'Hanya admin yang dapat mengonfirmasi pesanan manual.';
  end if;

  v_note := left(trim(coalesce(p_catatan, '')), 500);

  update public.orders
  set status = 'lunas',
      paid_at = coalesce(paid_at, now()),
      catatan = case
        when v_note = '' then 'Dikirim manual oleh admin'
        else 'Dikirim manual oleh admin: ' || v_note
      end
  where id = p_order_id
    and status = 'gagal'
    and lower(coalesce(catatan, '')) like '%saldo drip admin kurang%'
  returning * into v_order;

  if not found then
    raise exception 'Order tidak ditemukan, sudah berubah status, atau bukan order gagal karena saldo Drip kurang.';
  end if;

  return jsonb_build_object(
    'id', v_order.id,
    'status', v_order.status,
    'paid_at', v_order.paid_at
  );
end;
$$;

revoke all on function public.konfirmasi_pesanan_manual(text, text) from public;
grant execute on function public.konfirmasi_pesanan_manual(text, text) to authenticated;
