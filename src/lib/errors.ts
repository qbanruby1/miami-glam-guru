export function friendlyError(message: string): string {
  if (/schema cache|could not find the table|does not exist|PGRST205|42P01/i.test(message)) {
    return 'The Supabase tables are not ready yet. Apply the SQL migration, then reload.'
  }
  if (/bucket not found|Bucket not found/i.test(message)) {
    return 'The private academy bucket is not ready yet. Apply the SQL migration, then try the upload again.'
  }
  if (/payload too large|exceeded the maximum|entity too large|file size|413/i.test(message)) {
    return 'That file is over 50 MB, so it was not uploaded. Choose a smaller PDF or presentation.'
  }
  if (/row-level security|42501|permission denied/i.test(message)) {
    return 'Supabase refused that save. Apply the SQL migration, then sign in again.'
  }
  return message
}
