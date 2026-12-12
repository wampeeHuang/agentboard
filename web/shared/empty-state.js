/* Shared empty collection presentation. Arguments are application-owned text/actions. */
window.collectionEmpty = function(title, label, action) {
  return '<div class="collection-empty"><div class="empty-shelf" aria-hidden="true"><span></span><span></span><span></span></div><p>' + title + '</p>'
    + (label ? '<button type="button" class="empty-action" onclick="' + action + '">' + label + '</button>' : '') + '</div>';
};
