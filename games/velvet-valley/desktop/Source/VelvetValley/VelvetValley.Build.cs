using UnrealBuildTool;

public class VelvetValley : ModuleRules
{
    public VelvetValley(ReadOnlyTargetRules target) : base(target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new string[] {
            "Core", "CoreUObject", "Engine", "InputCore", "PhysicsCore", "ProceduralMeshComponent"
        });
    }
}
