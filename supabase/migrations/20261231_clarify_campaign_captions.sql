update public.portfolio_items
set description = null,
    updated_at = now()
where category = 'Campaign'
  and (
    (title = 'Avadh Property' and description = 'OUR CPC 25rs LESS then.')
    or (title = 'Urban Developers' and description = 'See Our Result as per Cost')
    or (title = 'Rameshwar Builders' and description = 'OUR KPI result')
  );
