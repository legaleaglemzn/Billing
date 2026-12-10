window.VX = window.VX || {};
VX.i18n = {
  hi: {
    appName:'व्यापारX अल्ट्रा ERP', appSub:'बिलिंग • खाता • स्टॉक • स्टाफ',
    nav_dashboard:'डैशबोर्ड (होम)', nav_billing:'बिलिंग / POS', nav_invoices:'सभी बिल व चालान',
    nav_parties:'पार्टियाँ व उधार खाता', nav_inventory:'स्टॉक, बैच व बारकोड', nav_payments:'उगाही, खर्च व गल्ला',
    nav_staff:'स्टाफ, अटेंडेंस व पेरोल', nav_reports:'42 एडवांस रिपोर्ट्स', nav_import:'डेटा ट्रांसफर (Vyapar/Excel)',
    nav_settings:'कस्टमाइज़ेशन व सुरक्षा', grp_main:'दैनिक व्यापार', grp_manage:'प्रबंधन (Khata • Marg • Staff)',
    grp_intel:'रिपोर्ट्स, माइग्रेशन व सेटिंग्स', quick_sale:'+ नया सेल बिल', quick_purchase:'+ खरीद बिल',
    quick_payin:'+ उगाही जमा', quick_expense:'+ नया खर्च', today_sale:'आज की बिक्री',
    total_receivable:'कुल लेना है (उधार)', stock_value:'कुल स्टॉक वैल्यू', net_profit:'असली मुनाफा (अनुमानित)'
  },
  en: {
    appName:'VyaparX Ultra ERP', appSub:'Billing • Khata • Stock • Staff',
    nav_dashboard:'Dashboard', nav_billing:'Fast Billing / POS', nav_invoices:'All Bills & Challans',
    nav_parties:'Parties & Udhaar Khata', nav_inventory:'Stock, Batch & Barcode', nav_payments:'Payments, Expense & Galla',
    nav_staff:'Staff, Attendance & Payroll', nav_reports:'42 Business Reports', nav_import:'Data Migration Hub',
    nav_settings:'Customization & Security', grp_main:'Daily Operations', grp_manage:'Management (Khata • Marg • Staff)',
    grp_intel:'Reports, Migration & Setup', quick_sale:'+ New Sale Bill', quick_purchase:'+ Purchase Bill',
    quick_payin:'+ Payment In', quick_expense:'+ Add Expense', today_sale:"Today's Sales",
    total_receivable:'Total Receivable', stock_value:'Stock Valuation', net_profit:'Est. Net Profit'
  }
};
VX.t = function(key) {
  const lang = (VX.db && VX.db.state && VX.db.state.ui && VX.db.state.ui.lang) || 'hi';
  return (VX.i18n[lang] && VX.i18n[lang][key]) || VX.i18n.hi[key] || key;
};
