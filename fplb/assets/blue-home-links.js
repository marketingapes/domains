/* The quiz, tools and deals used to be the homepage and now live at /dog-match/.
   Old links such as /#deals (emails, shares, ads) go there with their campaign tags kept. */
(function () {
  if (/^#(match|tools|deals|partners|amazon-deals|guides|faq|follow-blue|card-[a-z]+)$/.test(location.hash)) {
    location.replace('/dog-match/' + location.search + location.hash);
  }
})();
