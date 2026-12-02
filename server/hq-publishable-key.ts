export function isHqPublishableKey(value:unknown):value is string{
 return typeof value==='string'&&/^sb_publishable_[A-Za-z0-9_-]{16,200}$/.test(value)
}
