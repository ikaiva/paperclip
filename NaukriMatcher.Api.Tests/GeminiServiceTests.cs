using NaukriMatcher.Api.Models;
using NaukriMatcher.Api.Services;
using Xunit;

namespace NaukriMatcher.Api.Tests;

public class GeminiServiceTests
{
    // ---- Esc (XSS hardening) ----
    [Theory]
    [InlineData("<script>alert(1)</script>", "&lt;script&gt;alert(1)&lt;/script&gt;")]
    [InlineData("a & b", "a &amp; b")]
    [InlineData("Immediate Joiner (<=15d)", "Immediate Joiner (&lt;=15d)")]
    [InlineData("\"quoted\"", "&quot;quoted&quot;")]
    public void Esc_encodes_untrusted_text(string input, string expected)
        => Assert.Equal(expected, GeminiService.Esc(input));

    [Fact]
    public void Esc_null_becomes_empty() => Assert.Equal(string.Empty, GeminiService.Esc(null));

    // ---- CleanJsonString ----
    [Theory]
    [InlineData("```json\n{\"a\":1}\n```", "{\"a\":1}")]
    [InlineData("```\n{\"a\":1}\n```", "{\"a\":1}")]
    [InlineData("  {\"a\":1}  ", "{\"a\":1}")]
    public void CleanJsonString_strips_markdown_fences(string input, string expected)
        => Assert.Equal(expected, GeminiService.CleanJsonString(input));

    // ---- AlignWithCandidates robustness ----
    private static CandidateCardDto Card(string id) => new(id, "Dev", "5 Yrs", new(), "15 days", "Bengaluru", "Not disclosed", "snippet", null);

    [Fact]
    public void AlignWithCandidates_does_not_throw_on_duplicate_ids()
    {
        var originals = new List<CandidateCardDto> { Card("A"), Card("B") };
        var evaluated = new List<EvaluationResult>
        {
            new("A", 80, "WORTH OPENING", "x"),
            new("a", 90, "WORTH OPENING", "dup-lower"), // duplicate (case-insensitive)
            new("", 50, "MAYBE", "empty id skipped"),
        };
        var ex = Record.Exception(() => GeminiService.AlignWithCandidates(evaluated, originals));
        Assert.Null(ex);
        var result = GeminiService.AlignWithCandidates(evaluated, originals);
        Assert.Equal(2, result.Count);
    }

    [Fact]
    public void AlignWithCandidates_is_case_insensitive_on_candidate_id()
    {
        var result = GeminiService.AlignWithCandidates(
            new List<EvaluationResult> { new("cand_101", 77, "WORTH OPENING", "match") },
            new List<CandidateCardDto> { Card("CAND_101") });
        Assert.Single(result);
        Assert.Equal(77, result[0].MatchPercentage);
        Assert.Equal("WORTH OPENING", result[0].Recommendation);
    }

    [Fact]
    public void AlignWithCandidates_fills_missing_with_maybe_and_preserves_order()
    {
        var originals = new List<CandidateCardDto> { Card("A"), Card("B"), Card("C") };
        var evaluated = new List<EvaluationResult> { new("C", 90, "WORTH OPENING", "x"), new("A", 10, "SKIP", "y") };
        var result = GeminiService.AlignWithCandidates(evaluated, originals);
        Assert.Equal(new[] { "A", "B", "C" }, result.Select(r => r.CandidateId));
        Assert.Equal(10, result[0].MatchPercentage);
        Assert.Equal("MAYBE", result[1].Recommendation); // B synthesized
        Assert.Equal(50, result[1].MatchPercentage);
        Assert.Equal(90, result[2].MatchPercentage);
    }

    // ---- BuildDeterministicSearchString ----
    [Fact]
    public void BuildDeterministicSearchString_groups_dotnet_and_adds_role()
    {
        var jd = new JobDescriptionDto("Senior .NET Developer", "", new List<string> { "C#", ".NET Core", "Dapper" }, null, 30);
        var s = GeminiService.BuildDeterministicSearchString(jd);
        Assert.Contains("\".NET\" OR \"dot net\" OR \"C#\"", s);
        Assert.Contains("\"Dapper\"", s);
        Assert.Contains("developer\" OR \"engineer\" OR \"programmer", s);
    }

    // ---- FormatExecutiveSummaryHtml safety + tokens ----
    [Fact]
    public void FormatExecutiveSummaryHtml_escapes_untrusted_and_uses_tokens_no_script()
    {
        var html = GeminiService.FormatExecutiveSummaryHtml(
            rawSummary: "Strong <script>alert(1)</script> candidate",
            techAudits: new List<TechUsageAudit> { new("C#<img>", true, "evidence <b>x</b>", "Primary / Production") },
            noticePeriodCategory: "Immediate Joiner",
            relievedDate: "Relieved <script>onmouseover=evil</script>");
        Assert.DoesNotContain("<script>", html);
        Assert.Contains("&lt;", html);                 // escaping applied
        Assert.Contains("Immediate Joiner (&lt;=15d)", html);
        Assert.Contains("var(--c-", html);             // palette tokens, no raw hex fonts
        Assert.DoesNotContain("font-size", html);
        Assert.DoesNotContain("font-family", html);
    }

    // ---- ParseProfileAnalysisFallback hardening ----
    [Fact]
    public void ParseProfileAnalysisFallback_tolerates_missing_and_wrong_typed_fields()
    {
        var json = """{ "overallSuitabilityScore": "not-a-number", "strengths": [1, "ok"], "techAudits": [{"technology":"C#","actuallyUsedInCareer":"true"}], "interviewQuestions": [] }""";
        var profile = new DetailedCandidateProfileDto("id", "Name", "Dev", "5", "15d", "Loc", "na", new(), new(), "", "");
        var jd = new JobDescriptionDto("Role", "", new List<string>(), null, 0);
        var ex = Record.Exception(() => GeminiService.ParseProfileAnalysisFallback(json, profile, jd));
        // hardened: wrong-typed fields must not throw GetInt32/GetBoolean/GetString
        Assert.Null(ex);
    }
}
