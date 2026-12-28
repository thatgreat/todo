import XCTest

final class LinkTests: XCTestCase {
    /// Lần mở đầu hỏi link, từ chối link sai, nhận link đúng rồi mở trang Claude.
    func testFirstLaunchAsksForLinkThenOpensPage() {
        let app = XCUIApplication()
        app.launch()
        let alert = app.alerts["Mở trang của bạn"]
        XCTAssertTrue(alert.waitForExistence(timeout: 60))
        alert.textFields.firstMatch.typeText("https://example.com/")
        alert.buttons["Mở"].tap()
        XCTAssertTrue(app.staticTexts["Link chưa đúng. Link cần bắt đầu bằng https://claude.ai/artifact/"].waitForExistence(timeout: 20))
        alert.textFields.firstMatch.typeText("https://claude.ai/artifact/test")
        alert.buttons["Mở"].tap()
        XCTAssertTrue(app.webViews.staticTexts.firstMatch.waitForExistence(timeout: 90), "Trang không hiện chữ nào")
        XCTAssertFalse(app.buttons["Thử lại"].exists)
    }
}
