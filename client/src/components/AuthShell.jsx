// Shared frame for Login and Register: a brand panel on the left, the form on the right.
// The sample invoice is decorative. It uses the same worked example as the app's GST logic:
// 1 x Rs 10,000 with 10% discount at 18% GST, seller and client in the same state.
export default function AuthShell({ children }) {
  return (
    <div className="auth-split">
      <section className="auth-brand">
        <div className="brand">Bill<span>Sutra</span></div>

        <div>
          <h1>Every invoice, taxed correctly.</h1>
          <p className="auth-lede">
            BillSutra picks CGST + SGST or IGST from your client’s state, tracks every payment,
            and totals your GST month by month.
          </p>

          <div className="specimen" aria-hidden="true">
            <div className="spec-head">
              <strong>Tax invoice</strong>
              <span>INV-2026-27-0001</span>
            </div>
            <table className="spec-table">
              <tbody>
                <tr><td>Website design</td><td className="num">₹10,000.00</td></tr>
                <tr><td>Discount 10%</td><td className="num">−₹1,000.00</td></tr>
                <tr className="spec-rule"><td>Taxable value</td><td className="num">₹9,000.00</td></tr>
                <tr><td>CGST 9%</td><td className="num">₹810.00</td></tr>
                <tr><td>SGST 9%</td><td className="num">₹810.00</td></tr>
                <tr className="spec-total"><td>Total</td><td className="num">₹10,620.00</td></tr>
              </tbody>
            </table>
            <p className="spec-note">Sample. Same state, so the tax is split. For another state it becomes ₹1,620.00 IGST.</p>
          </div>
        </div>

        <p className="auth-foot">Built for freelancers and small businesses in India.</p>
      </section>

      <section className="auth-panel">{children}</section>
    </div>
  );
}
