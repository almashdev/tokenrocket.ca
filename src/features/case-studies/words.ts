// The case study approval's words, shared by the website page and the app's view document.
export const CASE = {
  lead: 'We would like to put this on our site. Nothing is published unless you approve it. Change any words you like: what you approve is exactly what we publish.',
  figures: 'The figures come from the reports we published to you. To correct one, write to us on your project page.',
  named: 'You may show our name',
  approve: 'Approve this text', decline: 'No, do not publish it', withdraw: 'Withdraw the case study',
  state: {
    draft: 'We are changing the text. We email you when it is ready to read again.',
    approved: 'Thank you. It goes on the site after one last check by our team. You can withdraw it at any time.',
    published: 'It is on the site. You can withdraw it at any time, and it leaves the site at once.',
    declined: 'You said no, and that is fine. Nothing was published.',
    withdrawn: 'You withdrew it. It is not on the site.'
  } as Record<string, string>
}
