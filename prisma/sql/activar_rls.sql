-- Ejecutar en Supabase > SQL Editor después de la primera migración.
-- Activa RLS sin políticas: la API pública de Supabase no puede leer ni escribir estas tablas.
-- Prisma sigue funcionando porque se conecta como dueño de la base de datos.
alter table public.leads               enable row level security;
alter table public.cotizaciones        enable row level security;
alter table public.financieras         enable row level security;
alter table public.tipos_vehiculo      enable row level security;
alter table public.autos               enable row level security;
alter table public.folios_consecutivo  enable row level security;
alter table public.envios_correo       enable row level security;
alter table public._prisma_migrations  enable row level security;
