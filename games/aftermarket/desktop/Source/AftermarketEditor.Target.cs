using UnrealBuildTool;

public class AftermarketEditorTarget : TargetRules
{
    public AftermarketEditorTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
        ExtraModuleNames.Add("Aftermarket");
    }
}
