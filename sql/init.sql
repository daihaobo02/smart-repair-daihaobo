-- 练习四：智能报修小助手 —— repairs 报修单表
-- 字段：编号 / 报修人 / 办公区 / 设备 / 故障描述 / 状态 / AI建议 / 提交时间
-- 状态：pending 待处理 · processing 处理中 · done 已完成

create table if not exists public.repairs (
  id bigint generated always as identity primary key,
  name text not null,
  area text not null,
  device text not null,
  description text not null,
  status text not null default 'pending',
  ai_suggestions text,
  created_at timestamptz not null default now()
);

-- 开启行级安全
alter table public.repairs enable row level security;

-- 匿名（前端客户端）读写策略：本练习为单人演示，开放本组表的读写
drop policy if exists "anon select repairs" on public.repairs;
create policy "anon select repairs" on public.repairs for select to anon using (true);

drop policy if exists "anon insert repairs" on public.repairs;
create policy "anon insert repairs" on public.repairs for insert to anon with check (true);

drop policy if exists "anon update repairs" on public.repairs;
create policy "anon update repairs" on public.repairs for update to anon using (true);

drop policy if exists "anon delete repairs" on public.repairs;
create policy "anon delete repairs" on public.repairs for delete to anon using (true);

-- 表级授权（REST 直连需要）
grant usage on schema public to anon;
grant select, insert, update, delete on public.repairs to anon;
