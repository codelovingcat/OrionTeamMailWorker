// The preview is not the actual email. Neutralize clickable anchors without
// altering the sent markup or allowing the iframe to navigate to the portal.
export function staticPreviewHtml(html:string):string {
  const doc=new DOMParser().parseFromString(html,'text/html')
  for(const anchor of doc.querySelectorAll('a')){
    anchor.removeAttribute('href')
    anchor.removeAttribute('target')
    anchor.setAttribute('aria-disabled','true')
    anchor.style.cursor='default'
  }
  return '<!doctype html>'+doc.documentElement.outerHTML
}
