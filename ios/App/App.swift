import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = WebController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

/// Mở trang Việc theo tuần trong cửa sổ riêng. Việc và đăng nhập do trang đó giữ, ứng dụng không lưu gì thêm.
final class WebController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private let home = URL(string: Bundle.main.object(forInfoDictionaryKey: "AppURL") as? String ?? "") ?? URL(string: "https://claude.ai")!
    private var web: WKWebView!
    private let errorView = UIStackView()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default() // giữ đăng nhập giữa các lần mở
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false
        web.backgroundColor = .systemBackground
        let refresh = UIRefreshControl()
        refresh.addAction(UIAction { [weak self] _ in self?.reload() }, for: .valueChanged)
        web.scrollView.refreshControl = refresh

        let label = UILabel()
        label.text = "Không mở được trang.\nHãy kiểm tra mạng rồi thử lại."
        label.numberOfLines = 0
        label.textAlignment = .center
        label.font = .preferredFont(forTextStyle: .body)
        let retry = UIButton(configuration: .filled(), primaryAction: UIAction(title: "Thử lại") { [weak self] _ in self?.reload() })
        errorView.axis = .vertical
        errorView.alignment = .center
        errorView.spacing = 16
        errorView.isHidden = true
        errorView.addArrangedSubview(label)
        errorView.addArrangedSubview(retry)

        let safe = view.safeAreaLayoutGuide
        for v in [web!, errorView] {
            v.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(v)
        }
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: safe.topAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor),
            errorView.centerXAnchor.constraint(equalTo: safe.centerXAnchor),
            errorView.centerYAnchor.constraint(equalTo: safe.centerYAnchor),
            errorView.widthAnchor.constraint(lessThanOrEqualTo: safe.widthAnchor, constant: -48),
        ])
        web.load(URLRequest(url: home))
    }

    private func reload() {
        errorView.isHidden = true
        web.isHidden = false
        if web.url == nil { web.load(URLRequest(url: home)) } else { web.reload() }
    }

    private func isInside(_ url: URL) -> Bool {
        guard let host = url.host?.lowercased() else { return true }
        return ["claude.ai", "claude.com", "anthropic.com", "appleid.apple.com"].contains { host == $0 || host.hasSuffix("." + $0) }
    }

    /// Trang ngoài Claude mở bằng Safari. Google không cho đăng nhập trong ứng dụng nhúng, nên chỉ người dùng sang cách dùng email.
    private func openOutside(_ url: URL) {
        if url.host == "accounts.google.com" {
            let alert = UIAlertController(title: "Hãy đăng nhập bằng email",
                                          message: "Google không cho đăng nhập trong ứng dụng này. Nhập đúng địa chỉ email của tài khoản Claude, rồi điền mã được gửi tới email đó.",
                                          preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Đã hiểu", style: .default))
            present(alert, animated: true)
        } else if ["https", "http", "mailto", "tel"].contains(url.scheme ?? "") {
            UIApplication.shared.open(url)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, action.targetFrame?.isMainFrame == true, !isInside(url) else { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        openOutside(url)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url {
            if isInside(url) && url.host != nil { webView.load(action.request) } else if url.host != nil { openOutside(url) }
        }
        return nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.scrollView.refreshControl?.endRefreshing()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }

    private func failed(_ error: Error) {
        web.scrollView.refreshControl?.endRefreshing()
        let e = error as NSError
        // -999: bị thay bằng lần mở khác. 102: chính ứng dụng đã chặn để mở bằng Safari.
        if e.code == NSURLErrorCancelled || (e.domain == "WebKitErrorDomain" && e.code == 102) { return }
        web.isHidden = true
        errorView.isHidden = false
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { reload() }
}
