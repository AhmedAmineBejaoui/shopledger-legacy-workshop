var express = require('express');
var crypto = require('node:crypto');
var config = require('../config');
var store = require('../lib/store');
var reports = require('../lib/reports');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');

var router = express.Router();

router.get('/reports/dashboard', function (req, res) {
  var db = store.read();
  res.json({
    shop: config.shop,
    summary: reports.getDashboardSummary(db),
    recentAudit: (db.auditLog || []).slice(0, 12)
  });
});

router.get('/reports/gst-reconciliation', function (req, res) {
  var db = store.read();
  res.json(reports.getGstReconciliation(db));
});

// Cart live preview calculation for the POS drawer
router.post('/pricing/preview', function (req, res) {
  var db = store.read();
  var body = req.body || {};
  var rawItems = body.items || [];
  var resolved = [];

  for (var i = 0; i < rawItems.length; i++) {
    var p = null;
    for (var j = 0; j < db.products.length; j++) {
      if (db.products[j].id == rawItems[i].id) {
        p = db.products[j];
        break;
      }
    }
    if (p && rawItems[i].qty > 0) {
      resolved.push({
        id: p.id,
        name: p.name,
        hsn: p.hsn,
        price: p.price,
        qty: Number(rawItems[i].qty)
      });
    }
  }

  var sub = pricing.subtotal(resolved);
  var code = coupons.normalizeCode(body.coupon);
  var couponStatus = coupons.validate(code, sub);
  var totals = pricing.computeTotals(resolved, couponStatus.valid ? code : '');

  res.json({
    totals: totals,
    couponStatus: couponStatus
  });
});

function digest(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

router.get('/admin/export', function (req, res) {
  res.set('Cache-Control', 'no-store');

  // Never accept a credential in a URL or fall back to a source-code default.
  if (req.query && Object.prototype.hasOwnProperty.call(req.query, 'key')) {
    return res.status(400).json({ error: 'Use the Authorization header instead of query credentials' });
  }

  var configured = config.adminKey;
  if (typeof configured !== 'string' || !configured.trim() || /\s/.test(configured)) {
    return res.status(503).json({ error: 'Administrative export is not configured' });
  }

  var authorization = req.get('Authorization');
  var match = typeof authorization === 'string' && /^Bearer ([^\s]+)$/i.exec(authorization);
  if (!match || !crypto.timingSafeEqual(digest(match[1]), digest(configured))) {
    return res.sendStatus(403);
  }

  return res.json(store.read());
});

module.exports = router;
