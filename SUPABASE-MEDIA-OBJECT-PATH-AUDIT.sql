with media_references as (
  select
    invitation.id::text as record_id,
    'invitations'::text as table_name,
    'music_url'::text as column_name,
    invitation.owner_id::text as owner_id,
    invitation.music_url::text as reference_path,
    'audio'::text as expected_folder
  from public.invitations as invitation
  where invitation.music_url is not null

  union all

  select
    image.id::text as record_id,
    'gallery'::text as table_name,
    'image_url'::text as column_name,
    invitation.owner_id::text as owner_id,
    image.image_url::text as reference_path,
    'images'::text as expected_folder
  from public.gallery as image
  join public.invitations as invitation
    on invitation.id = image.invitation_id
  where image.image_url is not null

  union all

  select
    template.id::text as record_id,
    'templates'::text as table_name,
    'preview_url'::text as column_name,
    null::text as owner_id,
    template.preview_url::text as reference_path,
    'images'::text as expected_folder
  from public.templates as template
  where template.preview_url is not null
),
candidate_paths as (
  select
    media_references.*,
    split_part(reference_path, '/', 1) as path_owner_id,
    split_part(reference_path, '/', 2) as path_folder
  from media_references
  where reference_path !~* '^https?://'
    and (
      reference_path like '%/images/%'
      or reference_path like '%/audio/%'
      or reference_path ~* '^[0-9a-f-]{36}/(images|audio)/'
    )
)
select
  candidate_paths.record_id,
  candidate_paths.table_name,
  candidate_paths.column_name,
  candidate_paths.owner_id,
  candidate_paths.path_owner_id,
  candidate_paths.reference_path,
  case
    when exists (
      select 1
      from storage.objects as stored_object
      where stored_object.bucket_id = 'invitation-media'
        and stored_object.name = candidate_paths.reference_path
    ) then 'MATCHED_STORAGE_METADATA'
    else 'NOT_VISIBLE_OR_MISSING'
  end as storage_object_check,
  case
    when candidate_paths.reference_path ~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(images|audio)/[a-z0-9][a-z0-9._-]*$'
      and candidate_paths.path_folder = candidate_paths.expected_folder
    then 'VALID_FORMAT'
    else 'INVALID_FORMAT'
  end as format_validation,
  case
    when candidate_paths.table_name = 'templates' then
      case
        when exists (
          select 1
          from public.profiles as profile
          where profile.id::text = candidate_paths.path_owner_id
            and profile.role = 'admin'
        ) then 'ADMIN_OWNER'
        else 'NO_ADMIN_OWNER_MATCH'
      end
    when candidate_paths.owner_id is not null
      and candidate_paths.path_owner_id = candidate_paths.owner_id
      then 'MATCH'
    when candidate_paths.owner_id is null
      and exists (
        select 1
        from public.profiles as profile
        where profile.id::text = candidate_paths.path_owner_id
          and profile.role = 'admin'
      )
      then 'ADMIN_OWNER_FOR_NULL_INVITATION_OWNER'
    else 'MISMATCH'
  end as owner_validation
from candidate_paths
order by candidate_paths.table_name, candidate_paths.record_id;
