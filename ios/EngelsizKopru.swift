import SwiftUI
import WebKit
import UIKit
import AudioToolbox
import AuthenticationServices

private final class CallHaptic: NSObject, WKScriptMessageHandler {
    private let origin: URL
    init(origin: URL) { self.origin = origin }
    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let url = message.frameInfo.request.url,
              url.scheme == "https", url.host == origin.host,
              (url.port ?? 443) == (origin.port ?? 443),
              message.body as? String == "pulse",
              UIApplication.shared.applicationState == .active else { return }
        AudioServicesPlaySystemSound(kSystemSoundID_Vibrate)
    }
}

@main
struct EngelsizKopruApp: App {
    var body: some Scene {
        WindowGroup {
            AppView()
                // The page fills the screen and pads itself with the CSS safe-area insets.
                // The keyboard still shrinks the view, so the message field stays above it.
                .ignoresSafeArea(.container)
                .background(Color(red: 246 / 255, green: 246 / 255, blue: 249 / 255).ignoresSafeArea())
                .preferredColorScheme(.light)
        }
    }
}

struct AppView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> BridgeController {
        BridgeController()
    }

    func updateUIViewController(_ controller: BridgeController, context: Context) {}
}

final class BridgeController: UIViewController, WKNavigationDelegate, WKUIDelegate,
                              ASWebAuthenticationPresentationContextProviding {
    // Leave empty to run the bundled, single-device demo. Only set this to
    // the HTTPS origin of your own trusted installation, without a path.
    private let serverOrigin = "https://engelsiz-kopru.185-2-103-65.sslip.io"
    private var server: URL? {
        guard let url = URL(string: serverOrigin), url.scheme == "https",
              url.host != nil, url.user == nil, url.password == nil,
              url.query == nil, url.fragment == nil, url.path.isEmpty || url.path == "/"
        else { return nil }
        return url
    }
    private var localMode = true
    private var browser: WKWebView!
    // Google refuses sign-in inside an embedded page, so it runs in Apple's sign-in sheet.
    private var signIn: ASWebAuthenticationSession?
    private var localPage: URL? {
        Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 246 / 255, green: 246 / 255, blue: 249 / 255, alpha: 1)
        loadApp(offline: server == nil)
    }

    private func loadApp(offline: Bool) {
        localMode = offline
        browser?.stopLoading()
        browser?.removeFromSuperview()
        let config = WKWebViewConfiguration()
        if !offline, let origin = server {
            config.userContentController.add(CallHaptic(origin: origin), name: "callHaptic")
        }
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .audio
        if offline { config.websiteDataStore = .nonPersistent() }
        let web = WKWebView(frame: .zero, configuration: config)
        browser = web
        web.translatesAutoresizingMaskIntoConstraints = false
        web.navigationDelegate = self
        web.uiDelegate = self
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsBackForwardNavigationGestures = true
        view.addSubview(web)
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: view.topAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        if !offline, let online = server {
            // The site's root is the introduction page; the app itself lives at /uygulama.
            web.load(URLRequest(url: online.appendingPathComponent("uygulama")))
        } else if let index = localPage {
            web.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
        } else {
            web.loadHTMLString("<html lang='tr'><meta name='viewport' content='width=device-width'><p style='margin:80px 24px'>Deneme dosyası bulunamadı. Xcode içinde Web klasörünün Copy Bundle Resources listesinde olduğunu kontrol edin.</p></html>", baseURL: nil)
        }
    }

    private func sameOrigin(_ url: URL) -> Bool {
        if localMode {
            return url.isFileURL && url.standardizedFileURL.path == localPage?.standardizedFileURL.path
        }
        guard let allowed = server else { return false }
        return url.scheme == "https" && url.host == allowed.host && (url.port ?? 443) == (allowed.port ?? 443)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if !localMode, sameOrigin(url), url.path == "/api/oauth-google" {
            decisionHandler(.cancel)
            startGoogle()
            return
        }
        if sameOrigin(url) || url.absoluteString == "about:blank" {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
        guard action.navigationType == .linkActivated else { return }
        let emergency = ["tel:112","sms:112"].contains(url.absoluteString)
        let help = url.scheme == "https" && ["112.gov.tr","www.112.gov.tr","www.openstreetmap.org","openstreetmap.org","leafletjs.com"].contains(url.host ?? "")
        if emergency || help { UIApplication.shared.open(url) }
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        view.window ?? ASPresentationAnchor()
    }

    private func startGoogle() {
        guard signIn == nil, let origin = server,
              var start = URLComponents(url: origin.appendingPathComponent("api/oauth-google"),
                                        resolvingAgainstBaseURL: false) else { return }
        // Known only to this app: the server hands the sign-in over only together with it.
        let secret = UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased()
        start.queryItems = [URLQueryItem(name: "app", value: secret)]
        guard let url = start.url else { return }
        let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "engelsizkopru") {
            [weak self] callback, _ in
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.signIn = nil
                // Closing the sheet leaves the app where it was.
                guard let callback = callback,
                      let code = URLComponents(url: callback, resolvingAgainstBaseURL: false)?
                        .queryItems?.first(where: { $0.name == "kod" })?.value,
                      var handoff = URLComponents(url: origin.appendingPathComponent("api/oauth-app"),
                                                  resolvingAgainstBaseURL: false) else { return }
                handoff.queryItems = [URLQueryItem(name: "kod", value: code),
                                      URLQueryItem(name: "app", value: secret)]
                if let target = handoff.url { self.browser.load(URLRequest(url: target)) }
            }
        }
        session.presentationContextProvider = self
        signIn = session
        if !session.start() { signIn = nil }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard presentedViewController == nil, frame.isMainFrame else { completionHandler(false); return }
        let prompt = UIAlertController(title: "Engelsiz Köprü", message: message, preferredStyle: .alert)
        prompt.addAction(UIAlertAction(title: "Vazgeç", style: .cancel) { _ in completionHandler(false) })
        prompt.addAction(UIAlertAction(title: "Onayla", style: .default) { _ in completionHandler(true) })
        present(prompt, animated: true)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showRecovery(for: webView) }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showRecovery(for: webView) }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        showRecovery(for: webView)
    }

    private func showRecovery(for webView: WKWebView) {
        guard webView === browser, presentedViewController == nil else { return }
        let info = localMode ? "Geçici deneme kayıtları sıfırlanacak." : "Bağlantıyı kontrol et veya cihazdaki örnek verilerle devam et."
        let alert = UIAlertController(title: "Uygulama açılamadı", message: info, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Yeniden dene", style: .default) { [weak self] _ in
            guard let self = self else { return }
            self.loadApp(offline: self.localMode)
        })
        if !localMode {
            alert.addAction(UIAlertAction(title: "Çevrimdışı dene", style: .default) { [weak self] _ in
                self?.loadApp(offline: true)
            })
        }
        present(alert, animated: true)
    }
}
